import { useEffect, useRef, useState } from 'react';
import { cameraPlatform, createCameraFrames } from './recognition/cameraFrames';

const preferredVideo = {
  facingMode: { ideal: 'user' },
  width: { ideal: 640 },
  height: { ideal: 480 },
};

function deviceMissing(error) {
  return error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError';
}

function cameraMessage(error) {
  if (error?.name === 'NotAllowedError')
    return 'Camera permission was denied. Allow it in your browser and retry.';
  if (error?.name === 'NotReadableError' || error?.name === 'TrackStartError')
    return 'The camera is busy. Close other camera apps and retry.';
  if (deviceMissing(error)) return 'The camera could not be opened. Check camera access and retry.';
  return error?.message || 'The camera could not be started.';
}

// A bare facingMode value is an exact constraint. Desktop webcams such as the
// Rapoo camera are listed in Chrome settings but do not advertise "user", so
// that request fails even after permission is granted.
export async function openCameraStream(mediaDevices) {
  if (!mediaDevices?.getUserMedia) throw new Error('Camera access requires HTTPS or localhost.');
  try {
    const video =
      cameraPlatform() === 'android'
        ? { ...preferredVideo, aspectRatio: { ideal: 4 / 3 } }
        : preferredVideo;
    return await mediaDevices.getUserMedia({ audio: false, video });
  } catch (error) {
    if (!deviceMissing(error)) throw error;
    const devices = await mediaDevices.enumerateDevices().catch(() => []);
    const cameras = devices.filter((device) => device.kind === 'videoinput' && device.deviceId);
    let last = error;
    for (const camera of cameras) {
      for (const video of [
        { deviceId: { exact: camera.deviceId }, width: { ideal: 640 }, height: { ideal: 480 } },
        { deviceId: { exact: camera.deviceId } },
      ]) {
        try {
          return await mediaDevices.getUserMedia({ audio: false, video });
        } catch (next) {
          last = next;
          if (next?.name === 'NotAllowedError' || next?.name === 'SecurityError') throw next;
        }
      }
    }
    try {
      return await mediaDevices.getUserMedia({ audio: false, video: true });
    } catch (next) {
      throw deviceMissing(next) ? last : next;
    }
  }
}

export function useCamera(onGeometryChange) {
  const videoRef = useRef(null),
    streamRef = useRef(null),
    frames = useRef(null),
    onChange = useRef(onGeometryChange),
    mounted = useRef(true),
    generation = useRef(0);
  onChange.current = onGeometryChange;
  const [aspectRatio, setAspectRatio] = useState('4/3'),
    [active, setActive] = useState(false),
    [error, setError] = useState(null),
    [starting, setStarting] = useState(false);
  const release = () => {
    generation.current++;
    frames.current?.dispose();
    frames.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.onresize = null;
      videoRef.current.srcObject = null;
    }
  };
  const stop = () => {
    release();
    setActive(false);
    setStarting(false);
  };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      release();
    };
  }, []);
  async function start() {
    const token = ++generation.current;
    setStarting(true);
    setError(null);
    try {
      const stream = await openCameraStream(navigator.mediaDevices);
      if (!mounted.current || token !== generation.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error('Camera preview is not on the page yet.');
      const buffer = createCameraFrames(cameraPlatform(), (next, changed) => {
        if (token !== generation.current) return;
        setAspectRatio(`${next.width}/${next.height}`);
        if (changed) {
          if (onChange.current) onChange.current();
          else {
            stop();
            setError('Camera dimensions changed. Start a fresh capture.');
          }
        }
      });
      frames.current = buffer;
      video.onresize = () => buffer.resize(video);
      video.playsInline = true;
      video.muted = true;
      video.srcObject = stream;
      await video.play();
      if (token === generation.current) buffer.resize(video);
      if (token !== generation.current || !mounted.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        if (mounted.current && token === generation.current) {
          setActive(false);
          setError('Camera disconnected. Start it again.');
        }
      });
      setActive(true);
    } catch (error) {
      if (token !== generation.current) return;
      if (mounted.current) {
        stop();
        setActive(false);
        setError(cameraMessage(error));
      }
    } finally {
      if (mounted.current && token === generation.current) setStarting(false);
    }
  }
  function capture(motion = false) {
    const video = videoRef.current;
    if (!streamRef.current?.active || !video?.videoWidth || !video.videoHeight || !frames.current)
      throw new Error('Camera is not ready. Start it and retry.');
    const buffer = frames.current;
    buffer.resize(video);
    if (frames.current !== buffer)
      throw new Error('Camera dimensions changed. Start a fresh capture.');
    return buffer.capture(video, motion);
  }
  const motionFromSource = () => frames.current.motionFromSource();
  return { videoRef, aspectRatio, active, error, starting, start, stop, capture, motionFromSource };
}
