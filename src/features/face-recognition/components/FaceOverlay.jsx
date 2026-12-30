import { LivenessMeter } from './LivenessMeter';
import { useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { LivenessPrompt } from './LivenessPrompt';
import { ClosestRecord, identificationPresentation } from './ClosestRecord';
import { LightingFeedback } from './LightingFeedback';
import { formatPercentage } from '@/utils/hooks/faceRecognition/recognition/matchPolicy';
export function overlayBox(box, frameSize, size, mirrored = true) {
  const scale = Math.max(size[0] / frameSize[0], size[1] / frameSize[1]);
  const x = box[0] * scale - (frameSize[0] * scale - size[0]) / 2,
    y = box[1] * scale - (frameSize[1] * scale - size[1]) / 2;
  return {
    left: mirrored ? size[0] - x - box[2] * scale : x,
    top: y,
    width: box[2] * scale,
    height: box[3] * scale,
  };
}
function FaceLabel({
  face,
  box,
  size,
  showInstructions,
  liveness,
  status,
  actionLabel,
  similarity,
  maxLabelWidth,
  labelLeft,
  passRate,
}) {
  const ref = useRef(null),
    [height, setHeight] = useState(64);
  useEffect(() => {
    const observer = new ResizeObserver(() =>
      setHeight(ref.current.getBoundingClientRect().height),
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const small = size[0] < 480 || size[1] < 340;
  const width = Math.max(
    0,
    Math.min(size[0] - 16, maxLabelWidth, Math.max(small ? 260 : 190, box.width)),
  );
  const crowded = small && width < 220;
  const enrolling = showInstructions && face.enrollment?.active;
  const left =
    labelLeft ?? Math.max(8, Math.min(box.left + (box.width - width) / 2, size[0] - width - 8));
  const top = small ? 8 : Math.max(8, Math.min(box.top - height - 14, size[1] - height - 16));
  const faceSimilarity = face.identification ? face.identification.similarity : similarity;
  return (
    <Box
      ref={ref}
      data-testid="face-label"
      data-track-id={face.trackId}
      sx={{
        position: 'absolute',
        left,
        top,
        width,
        maxHeight: Math.max(0, size[1] - 16),
        overflow: 'hidden',
        boxSizing: 'border-box',
        zIndex: 2,
        bgcolor: 'rgba(8,29,27,.88)',
        color: 'white',
        p: small ? 0.5 : 1,
        borderRadius: 1,
        border: '1px solid rgba(255,255,255,.25)',
        overflowWrap: 'anywhere',
      }}
    >
      {enrolling && (
        <Box sx={{ mb: small ? 0.25 : 0.75 }}>
          {face.enrollment?.person && (
            <Box
              sx={{
                fontSize: 12,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {small && `#${face.trackId} · `}
              Enrolling {face.enrollment.person.displayName}
            </Box>
          )}
          <LivenessPrompt
            compact
            liveness={face.enrollment.liveness}
            status={face.enrollment.status}
            meter={face.meter}
            actionLabel={actionLabel}
          />
        </Box>
      )}
      {!(enrolling && small) && (
        <Box data-testid="face-label-details" sx={{ fontSize: 11, lineHeight: small ? 1.22 : 1.4 }}>
          {face.identification && (
            <ClosestRecord identification={face.identification} compact overlay crowded={crowded} />
          )}
          {!crowded && 'Face '}#{face.trackId}
          {!small && ` · Detection ${(face.confidence * 100).toFixed(1)}%`}
          {faceSimilarity !== null && faceSimilarity !== undefined && (
            <>
              {small ? ' · ' : <br />}
              {crowded
                ? 'Similarity '
                : face.identification?.tracked
                  ? 'Confirmed similarity: '
                  : 'Similarity: '}
              {formatPercentage(faceSimilarity)}
            </>
          )}
        </Box>
      )}
      <LivenessMeter
        meter={face.meter}
        instructions={showInstructions && !small}
        compact
        condensed={small}
        crowded={crowded}
        passRate={passRate}
      />
      <LightingFeedback
        lighting={face.quality?.lighting}
        guidance={showInstructions && !small}
        compact={small}
      />
    </Box>
  );
}

export function FaceOverlay({
  faces,
  frameSize,
  showInstructions = false,
  liveness,
  status,
  actionLabel,
  similarity = null,
  passRate = 90,
}) {
  const ref = useRef(null),
    [size, setSize] = useState([0, 0]);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setSize([entry.contentRect.width, entry.contentRect.height]),
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return (
    <Box
      ref={ref}
      aria-hidden="true"
      sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}
    >
      {frameSize &&
        faces.map((face) => {
          // Give crowded labels disjoint horizontal slots in mirrored screen
          // order. The box and label retain the same track key as faces move.
          const columns = faces.length > 1;
          const ordered = columns
            ? [...faces].sort((a, b) => {
                const first = overlayBox(a.box, frameSize, size);
                const second = overlayBox(b.box, frameSize, size);
                return first.left + first.width / 2 - second.left - second.width / 2;
              })
            : [];
          const slot = ordered.findIndex((f) => f.trackId === face.trackId);
          const slotWidth = (size[0] - 16) / faces.length;
          const box = overlayBox(face.box, frameSize, size),
            blocked = face.identification
              ? [
                  'unknown',
                  'ambiguous',
                  'quality_blocked',
                  'identity_conflict',
                  'waiting_for_analysis',
                ].includes(face.identification.status)
              : faces.length > 1 || face.reasonCode;
          return (
            <Box key={face.trackId}>
              <Box
                data-testid="face-box"
                data-track-id={face.trackId}
                sx={{
                  position: 'absolute',
                  ...box,
                  border: '2px solid',
                  borderColor: face.identification
                    ? identificationPresentation(face.identification).color
                    : blocked
                      ? '#ffbf47'
                      : '#68c9ff',
                  borderRadius: 1,
                }}
              />
              <FaceLabel
                face={face}
                box={box}
                size={size}
                maxLabelWidth={columns ? Math.max(0, slotWidth - 8) : size[0] - 16}
                labelLeft={columns ? 12 + slot * slotWidth : undefined}
                showInstructions={face.enrollment ? face.enrollment.active : showInstructions}
                liveness={face.enrollment?.liveness ?? liveness}
                status={face.enrollment?.status ?? (faces.length > 1 ? 'multiple_faces' : status)}
                actionLabel={actionLabel}
                passRate={passRate}
                similarity={
                  face.identification
                    ? face.identification.similarity
                    : faces.length === 1
                      ? similarity
                      : null
                }
              />
            </Box>
          );
        })}
      {showInstructions && faces.length === 0 && (
        <Box
          data-testid="no-face-instruction"
          sx={{
            position: 'absolute',
            top: 8,
            left: 8,
            right: 8,
            zIndex: 2,
            p: 1,
            borderRadius: 1,
            bgcolor: 'rgba(8,29,27,.88)',
            color: 'white',
          }}
        >
          <LivenessPrompt compact liveness={liveness} status={status} actionLabel={actionLabel} />
        </Box>
      )}
    </Box>
  );
}
