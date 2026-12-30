export function cameraPreviewSize(camera, limit = '100%') {
  const ratio = camera.active && camera.aspectRatio;
  return {
    aspectRatio: ratio || '4/3',
    width: '100%',
    maxWidth: ratio ? `min(${limit}, calc(65vh * ${ratio}))` : limit,
    mx: 'auto',
  };
}
