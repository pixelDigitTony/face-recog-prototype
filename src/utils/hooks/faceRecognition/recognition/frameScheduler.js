// Schedule only after the previous pipeline finishes: no queued video frames.
export function createFrameScheduler(video, analyze, onError, intervalMs = 125) {
  let running = false,
    callbackId,
    timer,
    lastMedia = -1,
    lastStart = -Infinity,
    inFlight;
  const schedule = () => {
    if (!running) return;
    if (video.requestVideoFrameCallback) callbackId = video.requestVideoFrameCallback(tick);
    else callbackId = requestAnimationFrame(tick);
  };
  async function tick(now) {
    if (!running) return;
    if (
      now - lastStart < intervalMs ||
      video.currentTime === lastMedia ||
      video.readyState < 2 ||
      !video.videoWidth ||
      !video.videoHeight
    ) {
      schedule();
      return;
    }
    lastStart = now;
    lastMedia = video.currentTime;
    try {
      inFlight = Promise.resolve().then(() => analyze(now));
      await inFlight;
    } catch (error) {
      if (running) onError(error);
    }
    if (running) timer = setTimeout(schedule, Math.max(0, intervalMs - (performance.now() - now)));
  }
  return {
    start() {
      if (!running) {
        running = true;
        schedule();
      }
    },
    stop() {
      running = false;
      clearTimeout(timer);
      if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(callbackId);
      else cancelAnimationFrame(callbackId);
      return inFlight;
    },
  };
}
