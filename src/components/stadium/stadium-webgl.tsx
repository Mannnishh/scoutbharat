"use client";

import { useEffect, useRef, type RefObject } from "react";
import {
  ACESFilmicToneMapping, AnimationMixer, Box3, Color, DirectionalLight, Group,
  HemisphereLight, MathUtils, Mesh, PCFShadowMap, PerspectiveCamera, PMREMGenerator,
  Scene, Texture, Vector3, WebGLRenderer, type Material,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const shots = [
  [1.04, .72, 17.5], [2.55, .48, 12], [3.85, .85, 16],
  [5.15, .56, 13.5], [6.95, .96, 17],
] as const;
type Props = { chapter: RefObject<number>; onMode: (mode: "webgl" | "fallback") => void };

function disposeModel(root: Group, bitmaps: Set<ImageBitmap>) {
  const materials = new Set<Material>();
  const textures = new Set<Texture>();
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      for (const value of Object.values(material)) if (value instanceof Texture) textures.add(value);
    }
  });
  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
  bitmaps.forEach((bitmap) => bitmap.close());
  bitmaps.clear();
}

export default function StadiumWebGL({ chapter, onMode }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const context = element.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "low-power" });
    if (!context) return;

    const abort = new AbortController();
    const scene = new Scene();
    const camera = new PerspectiveCamera(42, 1, .1, 80);
    const bitmaps = new Set<ImageBitmap>();
    const key = new DirectionalLight(0xffe3cf, 2.8);
    key.position.set(-6, 12, 7);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -.0005;
    Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: .5, far: 30 });
    key.shadow.camera.updateProjectionMatrix();
    scene.add(key, new HemisphereLight(0xdceaff, 0x243229, 1.5));
    scene.background = new Color(0x101a24);

    let renderer: WebGLRenderer | undefined;
    let environment: ReturnType<PMREMGenerator["fromScene"]> | undefined;
    let model: Group | undefined;
    let mixer: AnimationMixer | undefined;
    let frame = 0;
    let last = 0;
    let closed = false;
    let visible = true;
    let painted = false;
    let shaderFailed = false;
    let azimuth = shots[0][0] as number;
    let elevation = shots[0][1] as number;
    let distance = shots[0][2] as number;
    let pointerX = 0;
    let pointerY = 0;
    let aspect = 1;
    const look = new Vector3();

    function release() {
      if (closed) return;
      closed = true;
      abort.abort();
      cancelAnimationFrame(frame);
      if (model) {
        mixer?.stopAllAction();
        mixer?.uncacheRoot(model);
        disposeModel(model, bitmaps);
      } else {
        bitmaps.forEach((bitmap) => bitmap.close());
        bitmaps.clear();
      }
      key.shadow.dispose();
      environment?.dispose();
      renderer?.dispose();
    }

    function fail() {
      release();
      onMode("fallback");
    }

    function resize() {
      if (!renderer || !element || closed) return;
      const width = element.clientWidth, height = element.clientHeight;
      if (!width || !height) return;
      aspect = width / height;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, width < 768 ? 1.5 : 2));
      renderer.setSize(width, height, false);
    }

    function render(now: number) {
      frame = 0;
      if (!renderer || !model || closed || !visible || document.hidden) return;
      if (last && now - last < 1000 / 30) { frame = requestAnimationFrame(render); return; }
      const dt = last ? Math.min(.065, (now - last) / 1000) : 1 / 30;
      last = now;
      const position = MathUtils.clamp(chapter.current, 0, 4);
      const index = Math.min(Math.floor(position), 3);
      const blend = MathUtils.smoothstep(position - index, .15, 1);
      const a = shots[index], b = shots[index + 1];
      azimuth = MathUtils.damp(azimuth, MathUtils.lerp(a[0], b[0], blend) + pointerX * .18, 4, dt);
      elevation = MathUtils.damp(elevation, MathUtils.lerp(a[1], b[1], blend) + pointerY * .15, 4, dt);
      distance = MathUtils.damp(distance, MathUtils.lerp(a[2], b[2], blend), 4, dt);
      const radius = distance * (aspect < 1 ? Math.min(2.1, 1 / aspect) : 1);
      camera.position.set(Math.sin(azimuth) * Math.cos(elevation) * radius,
        Math.sin(elevation) * radius, Math.cos(azimuth) * Math.cos(elevation) * radius);
      // Shift the stadium away from the editorial copy on wide screens.
      const offset = aspect > 1.2 ? (position < 1 ? -2.4 : position < 2 ? 1.5 : 0) : 0;
      const lateral = MathUtils.damp(look.x * Math.cos(azimuth) - look.z * Math.sin(azimuth), offset, 4, dt);
      // On portrait screens, keep the opening stadium above the headline.
      const portraitLift = aspect < 1 ? radius * .15 * (1 - MathUtils.smoothstep(position, .8, 1.8)) : 0;
      const targetY = MathUtils.damp(look.y, 1 - portraitLift, 4, dt);
      look.set(Math.cos(azimuth) * lateral, targetY, -Math.sin(azimuth) * lateral);
      camera.lookAt(look);
      mixer?.update(dt * (1 + .2 * Math.sin(position * Math.PI)));
      try {
        renderer.render(scene, camera);
        if (shaderFailed) throw new Error("Stadium shader failed");
        if (!painted) {
          painted = true;
          onMode("webgl");
        }
        frame = requestAnimationFrame(render);
      } catch {
        fail();
      }
    }

    function resume() {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (!closed && visible && !document.hidden && model) frame = requestAnimationFrame(render);
    }

    function pointer(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      pointerX = event.clientX / innerWidth * 2 - 1;
      pointerY = event.clientY / innerHeight * 2 - 1;
    }

    async function load() {
      try {
        renderer = new WebGLRenderer({ canvas: element!, context: context! });
        renderer.toneMapping = ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = PCFShadowMap;
        renderer.debug.onShaderError = () => { shaderFailed = true; };
        const pmrem = new PMREMGenerator(renderer);
        const room = new RoomEnvironment();
        try {
          environment = pmrem.fromScene(room, .04);
          scene.environment = environment.texture;
          scene.environmentIntensity = .65;
        } finally {
          room.dispose();
          pmrem.dispose();
        }
        const loader = new GLTFLoader();
        // Decode embedded images directly. The default loader makes blob URLs,
        // which would require relaxing the site's image and connect policies.
        loader.register((parser) => {
          const cache = new Map<number, Promise<Texture>>();
          parser.loadImageSource = (index) => {
            const image = parser.json.images[index];
            if (image.uri || image.bufferView === undefined) return Promise.reject(new Error("Expected embedded texture"));
            const cached = cache.get(index);
            if (cached) return cached.then((texture) => texture.clone());
            const pending = parser.getDependency("bufferView", image.bufferView).then(async (buffer: ArrayBuffer) => {
              const bitmap = await createImageBitmap(new Blob([buffer], { type: image.mimeType }), {
                premultiplyAlpha: "none", colorSpaceConversion: "none",
              });
              if (closed) { bitmap.close(); throw new Error("Stadium closed"); }
              bitmaps.add(bitmap);
              const texture = new Texture(bitmap);
              texture.needsUpdate = true;
              return texture;
            });
            cache.set(index, pending);
            return pending;
          };
          return { name: "embedded-stadium-textures" };
        });
        const response = await fetch("/models/stadium.glb", { signal: abort.signal });
        if (!response.ok) throw new Error("Stadium unavailable");
        const gltf = await loader.parseAsync(await response.arrayBuffer(), "/models/");
        if (closed) { disposeModel(gltf.scene, bitmaps); return; }
        // GLTFLoader assigns sRGB to base-color maps and leaves data maps linear.
        model = gltf.scene;
        if (bitmaps.size !== 3) throw new Error("Stadium textures missing");
        const bounds = new Box3().setFromObject(model);
        const center = bounds.getCenter(new Vector3());
        const size = bounds.getSize(new Vector3());
        const scale = 10 / Math.max(size.x, size.z);
        const stage = new Group();
        stage.scale.setScalar(scale);
        model.position.sub(new Vector3(center.x, bounds.min.y, center.z));
        model.traverse((object) => {
          if (object instanceof Mesh) {
            object.castShadow = true;
            object.receiveShadow = true;
          }
        });
        stage.add(model);
        scene.add(stage);
        mixer = new AnimationMixer(model);
        const clip = gltf.animations.find(({ name }) => name === "sports-soccer-ballAction");
        if (clip) mixer.clipAction(clip).play();
        resize();
        resume();
      } catch {
        if (!closed) fail();
      }
    }

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      resume();
    });
    intersection.observe(element.closest(".stadium-story") ?? element);
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", pointer, { passive: true });
    document.addEventListener("visibilitychange", resume);
    element.addEventListener("webglcontextlost", fail);
    void load();
    return () => {
      intersection.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", pointer);
      document.removeEventListener("visibilitychange", resume);
      element.removeEventListener("webglcontextlost", fail);
      release();
    };
  }, [chapter, onMode]);

  return <canvas ref={canvas} className="stadium-webgl-canvas" aria-hidden="true" />;
}
