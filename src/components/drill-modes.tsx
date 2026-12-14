"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useHydrated } from "./use-hydrated";

const gestures = ["Raise your left hand", "Raise your right hand", "Raise both hands", "Hold the ball at waist height"];
const sampleWidth = 48;
const sampleHeight = 27;

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function CameraPreview({ expiresAt }: { expiresAt: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const requestId = useRef(0);
  const startedAt = useRef<number | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [status, setStatus] = useState<"idle" | "requesting" | "live">("idle");
  const [message, setMessage] = useState("");
  const [gesture, setGesture] = useState(gestures[0]);
  const [activity, setActivity] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [timing, setTiming] = useState(false);

  const release = useCallback(() => {
    requestId.current++;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    startedAt.current = null;
  }, []);

  const stop = useCallback((notice: string) => {
    release();
    setStatus("idle");
    setTiming(false);
    setActivity(0);
    setSeconds(0);
    setMessage(notice);
  }, [release]);

  useEffect(() => {
    const onHide = () => stop("Camera stopped.");
    const onVisibility = () => { if (document.hidden) onHide(); };
    const deadline = window.setTimeout(() => stop("Your workspace session ended."),
      Math.max(0, Date.parse(expiresAt) - Date.now()));
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      release();
      clearTimeout(deadline);
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [expiresAt, release, stop]);

  useEffect(() => {
    if (status !== "live") return;
    const frame = document.createElement("canvas");
    frame.width = sampleWidth;
    frame.height = sampleHeight;
    const pixels = frame.getContext("2d", { willReadFrequently: true });
    // Use a single in-memory luminance buffer. It belongs only to this preview.
    const previous = new Uint8Array(sampleWidth * sampleHeight);
    let warmedUp = false;
    const sample = window.setInterval(() => {
      if (startedAt.current !== null) setSeconds(Math.floor((performance.now() - startedAt.current) / 1000));
      const element = video.current;
      if (!pixels || !element || element.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
      pixels.drawImage(element, 0, 0, sampleWidth, sampleHeight);
      const frameData = pixels.getImageData(0, 0, sampleWidth, sampleHeight).data;
      let delta = 0;
      for (let index = 0; index < previous.length; index++) {
        const offset = index * 4;
        const light = (frameData[offset] + 2 * frameData[offset + 1] + frameData[offset + 2]) >> 2;
        delta += Math.abs(light - previous[index]);
        previous[index] = light;
      }
      if (warmedUp) setActivity(Math.min(100, Math.round(delta / previous.length * 5)));
      warmedUp = true;
    }, 125);
    return () => {
      clearInterval(sample);
      previous.fill(0);
      frame.width = 0;
    };
  }, [status]);

  async function startCamera() {
    const element = video.current;
    if (!element || !confirmed || status !== "idle" || document.hidden || Date.now() >= Date.parse(expiresAt)) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage("Camera access needs HTTPS or localhost. You can run the guided simulation here.");
      return;
    }
    const currentRequest = ++requestId.current;
    setStatus("requesting");
    setMessage("Waiting for browser permission.");
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 960 }, height: { ideal: 540 } },
      });
      if (currentRequest !== requestId.current || document.hidden || Date.now() >= Date.parse(expiresAt)) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = media;
      for (const track of media.getVideoTracks()) {
        track.addEventListener("ended", () => {
          if (stream.current === media) stop("Camera disconnected. Reconnect it or run the guided simulation.");
        }, { once: true });
      }
      element.muted = true;
      element.srcObject = media;
      await element.play();
      if (currentRequest !== requestId.current) return;
      setGesture(gestures[crypto.getRandomValues(new Uint8Array(1))[0] % gestures.length]);
      setStatus("live");
      setMessage("Camera is live on this device.");
    } catch {
      if (currentRequest === requestId.current) stop("Camera could not start. Check browser permission or run the guided simulation.");
    }
  }

  function toggleTimer() {
    if (timing && startedAt.current !== null) {
      setSeconds(Math.floor((performance.now() - startedAt.current) / 1000));
      startedAt.current = null;
    } else {
      startedAt.current = performance.now();
      setSeconds(0);
    }
    setTiming(!timing);
  }

  return <section className="live-camera" aria-labelledby="live-camera-title">
    <h2 id="live-camera-title">Live camera</h2>
    <p>Adult practice only. Keep other people out of frame. The preview and motion meter stay in this tab. The gesture and 22 cm ring are framing cues.</p>
    <div className="camera-surface" data-live={status === "live"}>
      <video ref={video} autoPlay playsInline muted disablePictureInPicture disableRemotePlayback aria-label="Local camera preview" />
      <div className="camera-reticle" aria-hidden="true"><span>22 cm</span></div>
      <div className="camera-readouts">
        <span className="camera-signal">{status === "live" ? "LIVE" : "STANDBY"}</span>
        <output role="timer" aria-label="Drill timer">{formatTime(seconds)}</output>
        <span className="camera-cue">{status === "live" ? gesture : "Align a Size-5 ball inside the ring"}</span>
        <label>Motion activity <meter min={0} max={100} value={activity} /></label>
      </div>
    </div>
    <div className="camera-actions">
      {status === "idle" ? <>
        <label className="capture-check"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> I am 18 or older and practising on my own.</label>
        <button type="button" className="button button-primary" disabled={!confirmed} onClick={() => void startCamera()}>Enable camera</button>
      </> : <>
        <button type="button" className="button button-persona" onClick={() => stop("Camera stopped.")}>
          {status === "requesting" ? "Cancel camera request" : "Stop camera"}
        </button>
        {status === "live" && <button type="button" className="button button-primary" onClick={toggleTimer}>
          {timing ? "Stop drill timer" : "Start drill timer"}
        </button>}
      </>}
    </div>
    <p role="status">{message}</p>
  </section>;
}

export function DrillModes({ expiresAt, children }: { expiresAt: string; children: ReactNode }) {
  const [live, setLive] = useState(false);
  const ready = useHydrated();
  return <>
    <div className="drill-modes" role="group" aria-label="Drill mode">
      <button className="button button-persona" type="button" disabled={!ready} aria-pressed={live}
        onClick={() => setLive(true)}>Live Camera Mode</button>
      <button className="button button-persona" type="button" disabled={!ready} aria-pressed={!live}
        onClick={() => setLive(false)}>Run Guided Simulation</button>
    </div>
    {live && <CameraPreview expiresAt={expiresAt} />}
    <div hidden={live}>{children}</div>
  </>;
}
