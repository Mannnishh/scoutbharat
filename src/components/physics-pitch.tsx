"use client";

import { useEffect, useRef } from "react";
import type { Drill } from "@/domain/benchmarks";
import { canvasSurface, drawFootball } from "./football-canvas";

const paths = {
  sprint20: "M33 111H261",
  illinois: "M30 114 73 40 107 113 143 42 178 112 215 41 260 111",
  wall_pass: "M55 120 215 43 251 43 111 127",
} as const;

export function DrillField({ drill, run = 0 }: { drill: Drill; run?: number }) {
  return <svg viewBox="0 0 288 152" role="img" aria-label="Selected drill path over a marked football practice field">
      <path className="telemetry-field" d="M11 12H277V140H11Z M144 12V140 M11 43H58V109H11 M277 43H230V109H277Z" />
      <circle cx="144" cy="76" r="20" className="telemetry-field"/>
      <path key={drill} className="telemetry-route" d={paths[drill]} pathLength="100" />
      <g key={drill + run + "-ball"} className="telemetry-ball" data-drill={drill}>
        <circle r="5.2" /><path d="m0-2 2 1v2l-2 1-2-1v-2Zm0-3v3m-2 3-2 2m6-2 2 2" fill="#203027" stroke="#203027" strokeWidth=".7" />
      </g>
      {drill === "illinois" && [73, 143, 215].map((x) => <path key={x} d={`M${x - 5} 44l5 -10 5 10z`} className="telemetry-cone"/>)}
    </svg>;
}

export function PhysicsPitch({ drill }: { drill: Drill }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function render() {
      if (!element) return;
      cancelAnimationFrame(frame);
      const surface = canvasSurface(element);
      if (!surface) return;
      const { context, width, height } = surface;
      const start = performance.now();
      const x1 = width * .52, x2 = width * .93, base = height * .77, arc = height * .48;
      const radius = Math.min(width * .115, height * .29);
      function draw(now: number) {
        const t = motion.matches ? .52 : Math.min(1, (now - start) / 670);
        context.clearRect(0, 0, width, height);
        drawFootball(context, width * .25, height * .45, radius, .55 + t * .55);
        context.strokeStyle = "#f2b875";
        context.beginPath();
        context.moveTo(width * .25 - radius, height * .86);
        context.lineTo(width * .25 + radius, height * .86);
        context.moveTo(x1, base);
        context.quadraticCurveTo((x1 + x2) / 2, base - arc * 2, x2, base);
        context.stroke();
        context.fillStyle = "#d9f3c4";
        context.beginPath();
        context.arc(x1 + (x2 - x1) * t, base - arc * 4 * t * (1 - t), 3.5, 0, Math.PI * 2);
        context.fill();
        if (!motion.matches && t < 1) frame = requestAnimationFrame(draw);
      }
      draw(start);
    }
    const observer = new ResizeObserver(render);
    observer.observe(element);
    motion.addEventListener("change", render);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      motion.removeEventListener("change", render);
    };
  }, [drill]);
  return <section className="telemetry dugout" aria-label="Synthetic pitch telemetry">
    <h2>Pitch telemetry</h2>
    <DrillField drill={drill} />
    <canvas ref={canvas} className="telemetry-calibration" aria-hidden="true" />
    <div className="telemetry-metrics">
      <div><strong>22 cm</strong><span>Size-5 ball scale</span></div>
      <div><strong>9.8 m/s²</strong><span>Gravity reference</span></div>
    </div>
    <p>Calibration illustration based on synthetic measurements.</p>
  </section>;
}
