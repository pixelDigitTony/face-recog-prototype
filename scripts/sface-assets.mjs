import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import {
  digest,
  partName,
  sfaceHash,
  sfaceParts,
} from '../src/utils/hooks/faceRecognition/recognition/sfaceTransfer.js';

export function sfaceAssets() {
  return {
    name: 'lossless-sface-assets',
    apply: 'build',
    async generateBundle() {
      const root = new URL('../public/models/', import.meta.url);
      const { recognizer } = JSON.parse(await readFile(new URL('model-manifest.json', root)));
      const bytes = await readFile(new URL(recognizer.name, root));
      if ((await digest(bytes)) !== recognizer.sha256) throw new Error('Unverified SFace model.');
      if (recognizer.sha256 !== sfaceHash) return;
      let at = 0;
      for (const part of sfaceParts) {
        const original = bytes.subarray(at, at + part.size);
        if ((await digest(original)) !== part.sha256) throw new Error('Unexpected SFace part.');
        const shuffled = Buffer.from(original);
        const words = Math.floor(part.size / 4);
        for (let lane = 0; lane < 4; lane++)
          for (let i = 0; i < words; i++) shuffled[lane * words + i] = original[i * 4 + lane];
        this.emitFile({
          type: 'asset',
          fileName: 'models/' + partName(part),
          source: gzipSync(shuffled, { level: 6 }),
        });
        at += part.size;
      }
    },
  };
}
