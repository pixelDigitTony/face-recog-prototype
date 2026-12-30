import { afterEach, describe, it, expect, vi } from 'vitest';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import {
  modelBytes,
  restorePart,
  sfaceHash,
} from '@/utils/hooks/faceRecognition/recognition/sfaceTransfer';
const model = { name: 'face_recognition_sface_2021dec.onnx', sha256: sfaceHash };
const compressed = (bytes) => new Response(gzipSync(Uint8Array.from(bytes))).body;
afterEach(() => vi.unstubAllGlobals());

describe('lossless model transport', () => {
  it('restores interleaved lanes and the unaligned tail', async () => {
    const output = new Uint8Array(9);
    await restorePart(compressed([0, 4, 1, 5, 2, 6, 3, 7, 8]), output);
    expect([...output]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it('rejects oversized or incomplete parts', async () => {
    await expect(restorePart(compressed([1, 2, 3]), new Uint8Array(2))).rejects.toThrow(
      'Oversized',
    );
    await expect(restorePart(compressed([1, 2, 3]), new Uint8Array(4))).rejects.toThrow(
      'Incomplete',
    );
  });
  it('uses the verified original if the server returns an HTML fallback', async () => {
    const raw = readFileSync(new URL('../../public/models/' + model.name, import.meta.url));
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('<html>'))
      .mockResolvedValueOnce(new Response(raw));
    vi.stubGlobal('fetch', fetch);
    const bytes = await modelBytes('/models/', model, true);
    expect(Buffer.from(bytes).equals(raw)).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('rejects an invalid original after a failed compressed request', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 404 }))
        .mockResolvedValueOnce(new Response('wrong')),
    );
    await expect(modelBytes('/models/', model, true)).rejects.toThrow('Integrity');
  });
});
