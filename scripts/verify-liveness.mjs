import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const root = new URL('../public/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('models/liveness-manifest.json', root)));
for (const { path, sha256 } of [
  { path: 'models/' + manifest.name, sha256: manifest.sha256 },
  ...manifest.assets.map(({ name, sha256 }) => ({ path: 'runtime/mediapipe/' + name, sha256 })),
]) {
  const bytes = await readFile(new URL(path, root));
  if (createHash('sha256').update(bytes).digest('hex') !== sha256) {
    throw new Error(
      `Incorrect bytes in ${path}. Run node scripts/setup-liveness.mjs and verify the pinned runtime before building.`,
    );
  }
}
