"use client";

import { useEffect, useRef, type RefObject } from "react";
import { PCFShadowMap, Vector3, WebGLRenderer } from "three";
import { ballSpinAxes, createStadium, disposeStadium, groundOffset } from "./stadium-scene";

const shots = [
  { ball: [-3.6, 0, -.3], scale: .26, camera: [-.2, -1.05, .7], target: [-12, -.9, .1], fov: 38 },
  { ball: [-10.2, 2.4, -.2], scale: .26, camera: [-7.2, .1, 4.6], target: [-12.5, .5, -.3], fov: 40 },
  { ball: [-16.4, .2, -.6], scale: .26, camera: [-11.6, -.3, 3.4], target: [-15.5, .2, -.3], fov: 42 },
  { ball: [15.2, 0, -6.6], scale: .26, camera: [11.6, -.3, -4.4], target: [15.7, .4, -9.3], fov: 42 },
  { ball: [0, 0, 0], scale: .34, camera: [0, 8.5, 17], target: [0, -1.4, 0], fov: 40 },
].map(({ ball, camera, target, ...shot }) => ({
  ...shot, ball: new Vector3(...ball), camera: new Vector3(...camera), target: new Vector3(...target),
}));

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const ease = (value: number) => value * value * (3 - 2 * value);
const lerp = (a: number, b: number, fraction: number) => a + (b - a) * fraction;

type Props = { chapter: RefObject<number>; onMode: (mode: "webgl" | "fallback") => void };

export default function StadiumWebGL({ chapter, onMode }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let renderer: WebGLRenderer | undefined;
    let stadium: ReturnType<typeof createStadium> | undefined;
    let frame = 0;
    let active = false;
    let firstPaint = true;

    function release() {
      active = false;
      cancelAnimationFrame(frame);
      if (stadium) {
        stadium.releaseTurf();
        stadium.key.shadow.dispose();
        disposeStadium(stadium.scene);
        stadium = undefined;
      }
      if (renderer) {
        // React can replay the effect against the same canvas in development.
        renderer.dispose();
        renderer = undefined;
      }
    }

    try {
      const context = element.getContext("webgl2", {
        alpha: false, antialias: true, powerPreference: "low-power", preserveDrawingBuffer: false,
      });
      if (!context) {
        onMode("fallback");
        return;
      }
      renderer = new WebGLRenderer({ canvas: element, context });
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = PCFShadowMap;
      stadium = createStadium(Math.min(4, renderer.capabilities.getMaxAnisotropy()));
    } catch {
      release();
      onMode("fallback");
      return;
    }

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const previousBall = new Vector3();
    const scratch = new Vector3();
    const cameraPoint = new Vector3();
    const lookTarget = new Vector3();
    const history = Array.from({ length: 33 }, () => new Vector3());
    let historyIndex = 0;
    let velocity = 0;
    let previousY = window.scrollY;
    let last = 0;
    let started = 0;
    let width = 1;
    let height = 1;
    let renderingFailed = false;
    renderer.debug.onShaderError = () => { renderingFailed = true; };

    function resize() {
      if (!renderer || !stadium || !element) return;
      width = element.clientWidth;
      height = element.clientHeight;
      if (width <= 0 || height <= 0) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 760 ? 1.1 : 1.45));
      renderer.setSize(width, height, false);
      stadium.camera.aspect = width / height;
      stadium.camera.updateProjectionMatrix();
    }

    function render(now: number) {
      frame = 0;
      if (!active || !stadium || !renderer || document.hidden) return;
      frame = requestAnimationFrame(render);
      if (last && now - last < 1000 / 30) return;
      if (!started) started = now;
      const dt = last ? Math.min(.065, (now - last) / 1000) : 1 / 30;
      last = now;
      const time = (now - started) / 1000;
      const position = chapter.current;
      const index = Math.min(Math.floor(position), shots.length - 2);
      const blend = ease(clamp((position - index - .4) / .6));
      const a = shots[index], b = shots[index + 1];
      const delta = window.scrollY - previousY;
      previousY = window.scrollY;
      velocity = motion.matches ? 0 : lerp(velocity, delta / dt, Math.min(1, dt * 6));

      const { ball, camera, shadow, trail, dust, backNet, flags, hoarding, ambient, key, glows, beams } = stadium;
      const scale = lerp(a.scale, b.scale, blend) * (width / height < .9 ? .72 : 1);
      cameraPoint.lerpVectors(a.camera, b.camera, blend);
      lookTarget.lerpVectors(a.target, b.target, blend);
      scratch.lerpVectors(a.ball, b.ball, blend);
      if (width / height < .9) scratch.x = lerp(lookTarget.x, scratch.x, .35);
      const lift = motion.matches ? 0 : Math.min(Math.abs(velocity) / 9000, .12);
      scratch.y += groundOffset + scale + lift;
      if (!firstPaint && !motion.matches) {
        ball.rotateOnWorldAxis(ballSpinAxes[0], (scratch.z - previousBall.z) / scale);
        ball.rotateOnWorldAxis(ballSpinAxes[2], (previousBall.x - scratch.x) / scale);
        ball.rotateOnWorldAxis(ballSpinAxes[1], dt * (.35 + Math.min(Math.abs(velocity) / 900, 2.5)));
      }
      previousBall.copy(scratch);
      ball.position.copy(scratch);
      ball.scale.setScalar(scale);
      shadow.position.set(scratch.x, groundOffset + .01, scratch.z);
      shadow.scale.setScalar(scale * .94);
      shadow.material.opacity = .62 - Math.min(Math.max(scratch.y - groundOffset - scale, 0), 1) * .3;

      const intro = motion.matches ? 1 : 1 - Math.pow(1 - clamp(time / 3.2), 3);
      camera.position.copy(cameraPoint);
      camera.position.z += (1 - intro) * 3.4;
      camera.position.y += (1 - intro) * .5;
      if (!motion.matches) camera.position.x += Math.sin(time * .47) * .12;
      camera.lookAt(lookTarget);
      camera.rotation.z += Math.max(-.02, Math.min(.02, velocity / 60000));
      camera.fov = lerp(a.fov, b.fov, blend) + (1 - intro) * 8 + Math.min(Math.abs(velocity) / 500, 5);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      ball.material.uniforms.uKey.value.set(-.4, .9, .5).transformDirection(camera.matrixWorldInverse);
      ball.material.uniforms.uFill.value.set(.8, .2, .4).transformDirection(camera.matrixWorldInverse);

      const power = motion.matches ? 1 : ease(clamp(time / 1.6));
      const warmUp = power * (1 - .11 * Math.sin(time * 7) * (1 - power));
      ambient.intensity = .28 + warmUp * .62;
      key.intensity = 1.7 * warmUp;
      for (const { sprite, brightness } of glows) sprite.material.opacity = brightness * warmUp;
      for (const beam of beams) beam.opacity = .018 * warmUp;
      const travel = motion.matches ? 0 : clamp((Math.abs(velocity) - 250) / 1400);
      if (firstPaint) history.forEach((point) => point.copy(ball.position));
      historyIndex = (historyIndex + 1) % history.length;
      history[historyIndex].copy(ball.position);
      trail.forEach((streak, step) => {
        streak.visible = travel > .015;
        streak.position.copy(history[(historyIndex - step * 2 - 1 + history.length) % history.length]);
        streak.scale.setScalar(scale * (1.7 - step / 16 * 1.2));
        streak.material.opacity = travel * (1 - step / 16) * .4;
      });
      if (!motion.matches) {
        hoarding.offset.x = (time * .035) % 1;
        dust.rotation.y = time * .01;
        dust.position.y = Math.sin(time * .3) * .25;
        const impact = Math.sin(clamp((position - 1.55) / .65) * Math.PI);
        for (let point = 0; point < backNet.count; point++) {
          const x = backNet.getX(point);
          const y = backNet.getY(point);
          backNet.setZ(point, impact * .65 * Math.sin(1.7 * x - time * 12) * (1 - Math.abs(x / 4.5)) * (1 - Math.abs(y / 1.85)));
        }
        backNet.needsUpdate = true;
        flags.forEach(({ positions, rest }, flag) => {
          for (let point = 0; point < positions.count; point++) {
            const x = rest[point * 3];
            positions.setY(point, rest[point * 3 + 1] + Math.sin(time * 4 + x * 5 + flag) * .06 * x);
            positions.setZ(point, Math.sin(time * 5 + x * 6 + flag) * .14 * x);
          }
          positions.needsUpdate = true;
        });
      }
      try {
        renderer.render(stadium.scene, camera);
        if (renderingFailed) throw new Error("Stadium shader failed");
        if (firstPaint) onMode("webgl");
        firstPaint = false;
      } catch {
        release();
        onMode("fallback");
      }
    }

    function onVisibility() {
      if (!active) return;
      cancelAnimationFrame(frame);
      frame = 0;
      if (!document.hidden) {
        last = 0;
        previousY = window.scrollY;
        frame = requestAnimationFrame(render);
      }
    }
    function onContextLost() {
      release();
      onMode("fallback");
    }
    function onMotionChange() {
      if (!motion.matches) return;
      release();
      onMode("fallback");
    }

    resize();
    active = true;
    element.addEventListener("webglcontextlost", onContextLost);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    motion.addEventListener("change", onMotionChange);
    onVisibility();
    return () => {
      element.removeEventListener("webglcontextlost", onContextLost);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", onMotionChange);
      release();
    };
  }, [chapter, onMode]);

  return <canvas ref={canvas} className="stadium-webgl-canvas" aria-hidden="true" />;
}
