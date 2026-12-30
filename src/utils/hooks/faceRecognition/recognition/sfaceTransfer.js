// Delivery metadata belongs to the exact FP32 file. Keep it out of persisted model identities.
export const sfaceHash = '0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79';
export const sfaceParts = [
  { size: 20971520, sha256: 'f729ee9eb0a275a80ef0d12b1890c6bfbb57ad2600e472f52e21130e892e98b9' },
  { size: 17724833, sha256: '79aa121904c80659c911c37578c36a3a6fdd8c6c13149560e05c04f100e3f1b2' },
];
export const partName = (part) => `sface-${part.sha256.slice(0, 16)}.shuffle.bin`;

export async function digest(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Restore four byte lanes as chunks arrive, including the final unaligned ONNX byte.
export async function restorePart(input, output) {
  const reader = input.pipeThrough(new DecompressionStream('gzip')).getReader();
  const words = Math.floor(output.length / 4);
  let offset = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (offset + value.length > output.length) throw new Error('Oversized model part.');
      for (let i = 0; i < value.length; i++, offset++) {
        const index =
          offset < 4 * words ? (offset % words) * 4 + Math.floor(offset / words) : offset;
        output[index] = value[i];
      }
    }
    if (offset !== output.length) throw new Error('Incomplete model part.');
  } finally {
    await reader.cancel().catch(() => {});
  }
}

async function compressedModel(root) {
  const bytes = new Uint8Array(sfaceParts.reduce((size, part) => size + part.size, 0));
  let at = 0;
  for (const part of sfaceParts) {
    const response = await fetch(root + partName(part));
    if (!response.ok || !response.body) throw new Error('Missing compressed model part.');
    const target = bytes.subarray(at, at + part.size);
    await restorePart(response.body, target);
    if ((await digest(target)) !== part.sha256) throw new Error('Invalid model part.');
    at += part.size;
  }
  return bytes.buffer;
}

export async function modelBytes(root, model, compressed = import.meta.env.PROD) {
  if (compressed && model.sha256 === sfaceHash && typeof DecompressionStream === 'function') {
    try {
      return await compressedModel(root);
    } catch {
      // Hosts without sidecars and older webviews still have the verified original.
    }
  }
  const response = await fetch(root + model.name);
  if (!response.ok) throw new Error(`Missing model: ${model.name}`);
  const bytes = await response.arrayBuffer();
  if ((await digest(bytes)) !== model.sha256)
    throw new Error(`Integrity check failed: ${model.name}`);
  return bytes;
}
