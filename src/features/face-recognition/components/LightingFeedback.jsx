import { Box } from '@mui/material';
import { LIGHTING_FEEDBACK } from '@/utils/hooks/faceRecognition/recognition/lightingQuality';

export function LightingFeedback({ lighting, guidance = false, compact = false }) {
  const warnings = lighting?.warnings?.filter((code) => LIGHTING_FEEDBACK[code]) ?? [];
  if (!warnings.length) return null;
  if (compact)
    return (
      <Box data-testid="lighting-feedback" sx={{ fontSize: 11, lineHeight: 1.2 }}>
        {LIGHTING_FEEDBACK[warnings[0]].label}
      </Box>
    );
  return (
    <Box data-testid="lighting-feedback" sx={{ mt: 0.5, fontSize: '0.75rem' }}>
      {warnings.map((code) => (
        <Box key={code}>
          <Box component="span" sx={{ fontWeight: 700 }}>
            {LIGHTING_FEEDBACK[code].label}
          </Box>
          {guidance && ` · ${LIGHTING_FEEDBACK[code].guidance}`}
        </Box>
      ))}
    </Box>
  );
}
