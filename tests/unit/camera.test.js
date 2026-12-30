import { describe, expect, it } from 'vitest';
import { openCameraStream } from '@/utils/hooks/faceRecognition/useCamera';
import {
  cameraPlatform,
  frameGeometry,
  sameGeometry,
} from '@/utils/hooks/faceRecognition/recognition/cameraFrames';

const stream = { id: 'rapoo' };
describe('mobile capture sizing', () => {
  it('recognizes iPad desktop mode and Android WebView', () => {
    expect(cameraPlatform({ platform: 'MacIntel', maxTouchPoints: 5 })).toBe('ios');
    expect(cameraPlatform({ userAgent: 'Android 14; wv' })).toBe('android');
  });
  it.each(['ios', 'android'])(
    'keeps orientation and bounds both frame buffers on %s',
    (platform) => {
      for (const [w, h] of [
        [480, 640],
        [1920, 1080],
        [1080, 1920],
        [720, 720],
        [320, 240],
        [4032, 3024],
      ]) {
        const { recognition: r, motion: m } = frameGeometry(w, h, platform);
        expect(r.width * r.height).toBeLessThanOrEqual(640 * 480);
        expect(Math.max(r.width, r.height)).toBeLessThanOrEqual(640);
        expect(Math.max(m.width, m.height)).toBeLessThanOrEqual(platform === 'android' ? 384 : 320);
        for (const { width, height } of [r, m]) {
          expect(width).toBeLessThanOrEqual(w);
          expect(height).toBeLessThanOrEqual(h);
          expect(Math.abs(width * h - height * w)).toBeLessThanOrEqual(Math.max(w, h));
        }
      }
    },
  );
  it('invalidates rotation and preserves only an equivalent Android mode switch', () => {
    for (const platform of ['android', 'ios']) {
      const mode = (w, h) => frameGeometry(w, h, platform);
      expect(sameGeometry(mode(480, 640), mode(640, 480), platform)).toBe(false);
      expect(sameGeometry(mode(480, 640), mode(240, 320), platform)).toBe(false);
      expect(sameGeometry(mode(480, 640), mode(960, 1280), platform)).toBe(platform === 'android');
    }
  });
});
const missing = () =>
  Object.assign(new Error('Requested device not found'), { name: 'NotFoundError' });

describe('camera opening', () => {
  it('uses a listed camera when the preferred front-camera request finds none', async () => {
    const calls = [];
    const mediaDevices = {
      async getUserMedia(constraints) {
        calls.push(constraints);
        if (constraints.video?.facingMode) throw missing();
        return stream;
      },
      async enumerateDevices() {
        return [{ kind: 'videoinput', deviceId: 'rapoo-1', label: 'rapoo camera' }];
      },
    };
    await expect(openCameraStream(mediaDevices)).resolves.toBe(stream);
    expect(calls[1].video.deviceId).toEqual({ exact: 'rapoo-1' });
    expect(calls.some((call) => call.video?.facingMode === 'user')).toBe(false);
  });

  it('does not keep searching when the camera is busy', async () => {
    let calls = 0;
    const busy = Object.assign(new Error('Could not start video source'), {
      name: 'NotReadableError',
    });
    const mediaDevices = {
      async getUserMedia() {
        calls += 1;
        throw busy;
      },
      enumerateDevices: async () => {
        throw new Error('should not list devices');
      },
    };
    await expect(openCameraStream(mediaDevices)).rejects.toMatchObject({
      name: 'NotReadableError',
    });
    expect(calls).toBe(1);
  });
});
