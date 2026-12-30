export function expressionMotionFeatures(points, width, height) {
  if (
    !Array.isArray(points) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  )
    return { jawMotion: null, smileMotion: null };
  const distance = (a, b) => {
    const x = points[a],
      y = points[b];
    if (!x || !y || ![x.x, x.y, x.z, y.x, y.y, y.z].every(Number.isFinite)) return null;
    return Math.hypot((x.x - y.x) * width, (x.y - y.y) * height, (x.z - y.z) * width);
  };
  const scale = distance(33, 263),
    jaw = distance(13, 14),
    smile = distance(61, 291);
  if (!scale || jaw === null || smile === null) return { jawMotion: null, smileMotion: null };
  return { jawMotion: jaw / scale, smileMotion: smile / scale };
}

async function verified(url, digest) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Missing liveness asset: ${url}`);
  const bytes = await response.arrayBuffer();
  const actual = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
  if (actual !== digest)
    throw new Error('Liveness asset integrity check failed: ' + url.split('/').pop());
  return new Uint8Array(bytes);
}
export async function createLandmarker(payload) {
  const base = payload.baseUrl;
  const response = await fetch(`${base}models/liveness-manifest.json`);
  if (!response.ok) throw new Error('Liveness manifest missing.');
  const manifest = await response.json();
  const root = `${base}runtime/mediapipe`;
  const urls = [];
  // Resolve the runtime on this device. Load exactly the bytes we verified.
  async function asset(url, type) {
    const entry = manifest.assets.find((a) => url === `${root}/${a.name}`);
    if (!entry) throw new Error('Unrecognized liveness runtime.');
    const bytes = await verified(url, entry.sha256);
    const blob = URL.createObjectURL(new Blob([bytes], { type }));
    urls.push(blob);
    return blob;
  }
  try {
    const bundle = await asset(root + '/vision_bundle.js', 'text/javascript');
    if (typeof importScripts === 'function') importScripts(bundle);
    else
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = bundle;
        script.onload = () => {
          script.remove();
          resolve();
        };
        script.onerror = () => {
          script.remove();
          reject(new Error('Failed to initialize the motion library.'));
        };
        document.head.appendChild(script);
      });
    const Vision = globalThis.Vision;
    const files = await Vision.FilesetResolver.forVisionTasks(root);
    const wasmLoaderPath = await asset(files.wasmLoaderPath, 'text/javascript');
    const wasmBinaryPath = await asset(files.wasmBinaryPath, 'application/wasm');
    const modelAssetBuffer = await verified(`${base}models/${manifest.name}`, manifest.sha256);
    const landmarker = await Vision.FaceLandmarker.createFromOptions(
      { wasmLoaderPath, wasmBinaryPath },
      {
        // Some WebKit user agents omit Version/ and MediaPipe tries document.createElement in a worker.
        canvas:
          typeof document === 'undefined'
            ? new OffscreenCanvas(1, 1)
            : document.createElement('canvas'),
        baseOptions: { modelAssetBuffer, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numFaces: payload.numFaces ?? 1,
        minFaceDetectionConfidence: 0.7,
        minFacePresenceConfidence: 0.7,
        minTrackingConfidence: 0.7,
        outputFacialTransformationMatrixes: true,
        outputFaceBlendshapes: Boolean(payload.blink || payload.meter),
      },
    );
    return {
      manifest,
      observe: (frame, timestamp) => observe(landmarker, frame, timestamp),
      close: () => landmarker.close(),
    };
  } finally {
    for (const url of urls) URL.revokeObjectURL(url);
  }
}
function observe(landmarker, frame, timestamp) {
  const output = landmarker.detectForVideo(
    new ImageData(frame.data, frame.width, frame.height),
    timestamp,
  );
  const faces = output.faceLandmarks.flatMap((points, index) => {
    const matrix = output.facialTransformationMatrixes[index]?.data;
    if (!points || !matrix) return [];
    const xs = points.map((p) => p.x * (frame.referenceWidth ?? frame.width)),
      ys = points.map((p) => p.y * (frame.referenceHeight ?? frame.height));
    const value = (name) =>
      output.faceBlendshapes?.[index]?.categories.find((c) => c.categoryName === name)?.score ??
      null;
    const motion = expressionMotionFeatures(points, frame.width, frame.height);
    return [
      {
        timestamp,
        eyeBlinkLeft: value('eyeBlinkLeft'),
        eyeBlinkRight: value('eyeBlinkRight'),
        jawOpen: value('jawOpen'),
        mouthSmileLeft: value('mouthSmileLeft'),
        mouthSmileRight: value('mouthSmileRight'),
        ...motion,
        pitch: (Math.atan2(matrix[6], matrix[10]) * 180) / Math.PI,
        yaw: (Math.atan2(-matrix[2], Math.hypot(matrix[0], matrix[1])) * 180) / Math.PI,
        box: [
          Math.min(...xs),
          Math.min(...ys),
          Math.max(...xs) - Math.min(...xs),
          Math.max(...ys) - Math.min(...ys),
        ],
      },
    ];
  });
  return {
    yaw: null,
    box: null,
    timestamp,
    eyeBlinkLeft: null,
    eyeBlinkRight: null,
    ...faces[0],
    faces,
  };
}
