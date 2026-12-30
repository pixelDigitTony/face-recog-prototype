export function cameraPlatform(device = globalThis.navigator) {
  if (/Android/i.test(device?.userAgent)) return 'android';
  if (
    /iPhone|iPod|iPad/i.test(device?.userAgent) ||
    (device?.platform === 'MacIntel' && device.maxTouchPoints > 1)
  )
    return 'ios';
  return 'other';
}

export function frameGeometry(width, height, platform) {
  if (![width, height].every((n) => Number.isInteger(n) && n > 0))
    throw new Error('Waiting for a usable camera image.');
  const longEdge = Math.max(width, height);
  const size = (scale) => ({
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale)),
  });
  const scale = Math.min(1, 640 / longEdge, Math.sqrt(307200 / (width * height)));
  const recognition = size(scale);
  const motion = size(Math.min(scale, (platform === 'android' ? 384 : 320) / longEdge));
  return { width, height, recognition, motion };
}

export function sameGeometry(a, b, platform) {
  if (a.width === b.width && a.height === b.height) return true;
  return (
    platform === 'android' &&
    a.width * b.height === b.width * a.height &&
    ['recognition', 'motion'].every(
      (key) => a[key].width === b[key].width && a[key].height === b[key].height,
    )
  );
}

// Keep two small backing stores. Freeze the source before handing pixels to either worker.
export function createCameraFrames(platform, onChange) {
  let geometry, mediaTime;
  const make = () =>
    document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const source = make(),
    scaled = make();
  function resize(video) {
    if (!video.videoWidth || !video.videoHeight) return;
    if (geometry?.width === video.videoWidth && geometry.height === video.videoHeight) return;
    const next = frameGeometry(video.videoWidth, video.videoHeight, platform);
    const changed = geometry && !sameGeometry(geometry, next, platform);
    geometry = next;
    mediaTime = undefined;
    for (const [ctx, size] of [
      [source, next.recognition],
      [scaled, next.motion],
    ]) {
      ctx.canvas.width = size.width;
      ctx.canvas.height = size.height;
    }
    onChange(next, changed);
  }
  function capture(video, motion = false) {
    resize(video);
    const { width, height } = geometry.recognition;
    if (mediaTime !== video.currentTime) {
      source.drawImage(video, 0, 0, width, height);
      mediaTime = video.currentTime;
    }
    return readPixels(motion);
  }
  function readPixels(motion) {
    const { width, height } = geometry.recognition;
    const ctx = motion ? scaled : source;
    if (motion) scaled.drawImage(source.canvas, 0, 0, scaled.canvas.width, scaled.canvas.height);
    const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
    return {
      data: image.data,
      width: image.width,
      height: image.height,
      ...(motion ? { referenceWidth: width, referenceHeight: height } : {}),
    };
  }
  return {
    capture,
    resize,
    motionFromSource: () => readPixels(true),
    dispose() {
      // Release the backing stores immediately on mobile Safari.
      source.canvas.width = scaled.canvas.width = 0;
    },
  };
}
