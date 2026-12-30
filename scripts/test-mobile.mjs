// Production-bundle smoke test. Real inference, fixture pixels, no camera or saved identities.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium, webkit, devices } from 'playwright';
import { preview } from 'vite';

const jpeg = await readFile(new URL('../tests/fixtures/lena.jpg', import.meta.url));
const server = await preview({
  configFile: false,
  preview: { host: '127.0.0.1', port: 5189, strictPort: true },
});
try {
  for (const [engine, phone] of [
    [webkit, 'iPhone 13'],
    [chromium, 'Pixel 5'],
  ]) {
    const browser = await engine.launch(engine === chromium ? { channel: 'chrome' } : {});
    try {
      const page = await browser.newPage(devices[phone]);
      const errors = [],
        requests = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('request', (req) => requests.push(new URL(req.url()).pathname));
      await page.addInitScript(
        (src) => {
          const image = new Image();
          image.src = src;
          const source = document.createElement('canvas');
          const track = new EventTarget();
          track.stop = () => {
            track.ended = true;
          };
          const stream = {
            get active() {
              return !track.ended;
            },
            getTracks: () => [track],
            getVideoTracks: () => [track],
          };
          window.fixtureTrack = track;
          window.changeMode = (width, height) => {
            source.width = width;
            source.height = height;
            const ctx = source.getContext('2d');
            const size = Math.min(width, height);
            ctx.drawImage(image, (width - size) / 2, (height - size) / 2, size, size);
            document.querySelector('video')?.dispatchEvent(new Event('resize'));
          };
          Object.defineProperty(navigator, 'mediaDevices', {
            configurable: true,
            value: {
              getUserMedia: async (constraints) => {
                window.cameraConstraints = constraints;
                await image.decode();
                window.changeMode(960, 1280);
                return stream;
              },
            },
          });
          // Canvas.captureStream is unavailable in some WebKit test builds.
          const video = HTMLVideoElement.prototype;
          Object.defineProperties(video, {
            srcObject: {
              get() {
                return this.fixture;
              },
              set(value) {
                this.fixture = value;
              },
            },
            videoWidth: { get: () => source.width },
            videoHeight: { get: () => source.height },
            readyState: { get: () => 4 },
            currentTime: { get: () => Math.floor(performance.now() / 33) / 30 },
            play: { value: async () => {} },
            requestVideoFrameCallback: { value: undefined },
          });
          const draw = CanvasRenderingContext2D.prototype.drawImage;
          CanvasRenderingContext2D.prototype.drawImage = function (input, ...args) {
            return draw.call(this, input instanceof HTMLVideoElement ? source : input, ...args);
          };
        },
        'data:image/jpeg;base64,' + jpeg.toString('base64'),
      );
      try {
        await page.goto('http://127.0.0.1:5189/enroll');
        await page
          .getByRole('button', { name: 'Start live scan', exact: true })
          .click({ timeout: 8000 });
        const name = page.getByLabel("Detected person's name", { exact: true });
        const camera = page.getByTestId('live-camera');
        await name.waitFor({ timeout: 30000 });
        await page
          .locator('[data-testid="liveness-meter"][data-status="collecting"]')
          .first()
          .waitFor({ timeout: 15000 });
        assert.equal(
          await page.evaluate(() => window.cameraConstraints.video.facingMode.ideal),
          'user',
        );
        if (engine === chromium)
          assert.equal(
            await page.evaluate(() => window.cameraConstraints.video.aspectRatio.ideal),
            4 / 3,
          );
        const checkSize = async (ratio) => {
          const bounds = await camera.boundingBox();
          assert.ok(Math.abs(bounds.width / bounds.height - ratio) < 0.01, JSON.stringify(bounds));
          assert.ok(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          );
        };
        await checkSize(3 / 4);
        await name.fill('Mobile fixture');
        await page.getByRole('button', { name: 'Start checks', exact: true }).tap();
        await page
          .getByText('Enrolling Mobile fixture', { exact: true })
          .last()
          .waitFor({ timeout: 5000 });
        const bounds = await camera.boundingBox();
        assert.ok(
          bounds.y >= 0 && bounds.y + bounds.height <= page.viewportSize().height,
          'Camera should return to view after submitting the name.',
        );
        const oldId = await page.getByTestId('face-box').first().getAttribute('data-track-id');
        await page.evaluate(() => window.changeMode(1280, 960));
        await page.waitForFunction(
          (id) => {
            const box = document.querySelector('[data-testid=face-box]');
            return box && box.dataset.trackId !== id;
          },
          oldId,
          { timeout: 15000 },
        );
        await name.waitFor({ timeout: 15000 });
        assert.equal(await name.inputValue(), '');
        assert.equal(
          await page.evaluate(() => {
            const key = Object.keys(localStorage).find((k) => k.startsWith('stk:face-prototype:'));
            return JSON.parse(localStorage.getItem(key)).templates.length;
          }),
          0,
        );
        await checkSize(4 / 3);
        await page.evaluate(() => {
          Object.defineProperty(document, 'hidden', { configurable: true, value: true });
          document.dispatchEvent(new Event('visibilitychange'));
        });
        await page.waitForFunction(() => window.fixtureTrack.ended);
        await page.getByTestId('face-box').first().waitFor({ state: 'detached' });
        assert.equal(requests.filter((url) => url.endsWith('.shuffle.bin')).length, 2);
        assert.ok(!requests.some((url) => url.endsWith('sface_2021dec.onnx')));
        assert.equal(
          requests.filter((url) => url.includes('/mediapipe/') && url.endsWith('.wasm')).length,
          1,
        );
        assert.deepEqual(errors, []);
        console.log(
          phone,
          engine.name(),
          browser.version(),
          'passed portrait, rotation, compressed model, motion and background stop',
        );
      } catch (e) {
        console.error(
          phone,
          errors,
          requests.filter((url) => url.includes('/models/') || url.includes('/runtime/')),
          (await page.locator('body').innerText()).slice(-1100),
        );
        console.error(e.message);
        process.exitCode = 1;
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  await server.close();
}
