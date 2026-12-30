// MediaPipe loads its selected WASM loader via importScripts in a classic worker.
let runtime;
self.onmessage = async ({ data: { id, type, payload } }) => {
  try {
    if (type === 'initialize') {
      if (
        typeof OffscreenCanvas !== 'function' ||
        !new OffscreenCanvas(1, 1).getContext('webgl2')
      ) {
        self.postMessage({
          id,
          ok: false,
          code: 'NO_WORKER_CANVAS',
          error: 'Worker canvas unavailable.',
        });
        return;
      }
      const { createLandmarker } = await import(
        '../utils/hooks/faceRecognition/liveness/landmarkerRuntime.js'
      );
      runtime = await createLandmarker(payload);
    }
    const result =
      type === 'initialize' ? runtime.manifest : runtime.observe(payload.frame, payload.timestamp);
    self.postMessage({ id, ok: true, result });
  } catch (error) {
    self.postMessage({ id, ok: false, error: error.message });
  }
};
