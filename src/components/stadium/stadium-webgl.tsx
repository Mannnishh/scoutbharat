"use client";

import { useEffect, useRef, type RefObject } from "react";
import {
  ACESFilmicToneMapping, AnimationMixer, Box3, Color, DirectionalLight, Group,
  HemisphereLight, MathUtils, Mesh, PCFShadowMap, PerspectiveCamera, PMREMGenerator,
  Scene, SpotLight, Texture, Vector3, WebGLRenderer, PlaneGeometry, ShaderMaterial, SphereGeometry, type Material, type Object3D,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { matchBallMaterial } from "./stadium-materials";
import { createGrass } from "./stadium-grass";

const shots = [
  { eye: [.30, .035, .20], target: [-.055, .055, .065], ballRelative: true, scale: 3.5 },
  { eye: [.54, .12, .42], target: [-.18, .10, -.10], ballRelative: true, scale: 3 },
  { eye: [4.2, 3.35, 5.5], target: [0, .35, 0], ballRelative: false, scale: 3 },
  { eye: [.65, .22, .52], target: [-.04, .09, .025], ballRelative: true, scale: 2.6 },
  { eye: [9.5, 6.5, 12.5], target: [0, 2.7, 0], ballRelative: false, scale: 1 },
].map(({ eye, target, ...shot }) => ({ eye: new Vector3(...eye), target: new Vector3(...target), ...shot }));
type Props = { chapter: RefObject<number>; hub: RefObject<number>; onMode: (mode: "webgl" | "fallback") => void };

function disposeModel(root: Group, bitmaps: Set<ImageBitmap>) {
  const materials = new Set<Material>();
  const textures = new Set<Texture>();
  root.traverse((object) => {
    if (object instanceof SpotLight) object.dispose();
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

export default function StadiumWebGL({ chapter, hub, onMode }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const context = element.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "low-power" });
    if (!context) return;

    const abort = new AbortController();
    const scene = new Scene();
    const camera = new PerspectiveCamera(38, 1, .006, 30);
    const bitmaps = new Set<ImageBitmap>();
    const key = new DirectionalLight(0xfff0d6, 1.65);
    key.position.set(-6, 12, 7);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -.0005;
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: .5, far: 30 });
    key.shadow.camera.updateProjectionMatrix();
    scene.add(key, new HemisphereLight(0xcbdcf2, 0x243229, .6));
    scene.background = new Color(0x111923);

    let renderer: WebGLRenderer | undefined;
    let environment: ReturnType<PMREMGenerator["fromScene"]> | undefined;
    let model: Group | undefined;
    let mixer: AnimationMixer | undefined;
    let grass: ReturnType<typeof createGrass> | undefined;
    let ball: Object3D | undefined;
    let ballRadius = 0;
    let modelScale = 1;
    let groundY = 0;
    let artisticScale = shots[0].scale;
    let height3d = 0;
    let lift3d = 0;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const story = element.closest(".stadium-story");
    const ballPosition = new Vector3();
    const authoredScale = new Vector3();
    const authoredPosition = new Vector3();
    const matchBall = new Mesh(new SphereGeometry(1, 48, 32), matchBallMaterial());
    scene.add(matchBall);
    const contact = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uOpacity: { value: .94 } },
      vertexShader: "varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "uniform float uOpacity; varying vec2 vUv; void main(){float r=length(vUv-.5)*2.;gl_FragColor=vec4(.012,.018,.014,uOpacity*(1.-smoothstep(.28,1.,r)));}",
    }));
    contact.rotation.x = -Math.PI / 2;
    // Blend after the authored pitch markings, while retaining depth testing.
    contact.renderOrder = 2;
    scene.add(contact);
    let frame = 0;
    let last = 0;
    let closed = false;
    let visible = true;
    let painted = false;
    let shaderFailed = false;
    let pointerX = 0;
    let pointerY = 0;
    let aspect = 1;
    const desiredEye = new Vector3();
    const desiredTarget = new Vector3();
    const view = new Vector3();
    const right = new Vector3();
    const up = new Vector3(0, 1, 0);
    const look = shots[0].target.clone();
    camera.position.copy(shots[0].eye);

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
      contact.geometry.dispose();
      contact.material.dispose();
      matchBall.geometry.dispose();
      matchBall.material.dispose();
      if (grass) {
        grass.dispose();
        grass.geometry.dispose();
        grass.material.dispose();
      }
      window.removeEventListener("pointerdown", kick);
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
      if (grass) grass.count = width < 768 ? 600 : 1800;
    }

    function render(now: number) {
      frame = 0;
      if (!renderer || !model || closed || !visible || document.hidden) return;
      const dt = last ? Math.min(.5, (now - last) / 1000) : 1 / 60;
      last = now;
      const position = MathUtils.clamp(chapter.current, 0, 4);
      const index = Math.min(Math.floor(position), 3);
      const blend = MathUtils.smoothstep(position - index, .5, 1);
      const a = shots[index], b = shots[index + 1];
      if (!ball) return;
      // Reset the animated node before applying the artistic presentation scale.
      ball.scale.copy(authoredScale);
      ball.position.copy(authoredPosition);
      mixer?.update(Math.min(dt, .065));
      authoredScale.copy(ball.scale);
      authoredPosition.copy(ball.position);
      artisticScale = MathUtils.damp(artisticScale, MathUtils.lerp(a.scale, b.scale, blend), 5, dt);
      ball.scale.multiplyScalar(artisticScale);
      ball.getWorldPosition(ballPosition);
      // The baked animation runs below the turf surface. Preserve its lateral
      // motion while seating the enlarged sphere on the actual grass surface.
      ball.position.y += (groundY + ballRadius * artisticScale - ballPosition.y) / modelScale;
      ball.getWorldPosition(ballPosition);
      matchBall.position.copy(ballPosition);
      // The camera follows the grounded animation, so the kick reads against the pitch.
      if (height3d > 0 || lift3d > 0) {
        const step = Math.min(dt, .13);
        const gravity = 9.81 * modelScale;
        const impactSpeed = Math.sqrt(lift3d * lift3d + 2 * gravity * height3d);
        height3d += lift3d * step - gravity * step * step / 2;
        lift3d -= gravity * step;
        if (height3d <= 0) {
          height3d = 0;
          lift3d = impactSpeed * .55 > .04 ? impactSpeed * .55 : 0;
          if (lift3d === 0) element!.dataset.ballBouncing = "false";
        }
      }
      matchBall.position.y += height3d;
      ball.getWorldQuaternion(matchBall.quaternion);
      matchBall.scale.setScalar(ballRadius * artisticScale);
      // Keep the soft contact patch on the authored turf, below the ball.
      const shadowLift = Math.min(1, height3d / (ballRadius * artisticScale * 2));
      // The GLB's center marking rises 18 mm above the turf in model metres.
      contact.position.set(ballPosition.x, groundY + .021 * modelScale, ballPosition.z);
      contact.scale.setScalar(ballRadius * artisticScale * (4.8 + .6 * shadowLift));
      contact.material.uniforms.uOpacity.value = .94 - .34 * shadowLift;
      desiredEye.lerpVectors(a.eye, b.eye, blend);
      desiredTarget.lerpVectors(a.target, b.target, blend);
      const tracking = MathUtils.lerp(Number(a.ballRelative), Number(b.ballRelative), blend);
      desiredEye.addScaledVector(ballPosition, tracking);
      desiredTarget.addScaledVector(ballPosition, tracking);
      const heroWeight = 1 - MathUtils.smoothstep(position, .5, 1);
      const trialWeight = Math.max(0, 1 - Math.abs(position - 2.4) / .9);
      const radarWeight = Math.max(0, 1 - Math.abs(position - 3.4) / .7);
      const hubShift = (hub.current - 1.5);
      desiredEye.x += hubShift * .48 * trialWeight + hubShift * .045 * radarWeight;
      desiredTarget.z += hubShift * .32 * trialWeight + hubShift * .04 * radarWeight;
      if (aspect < 1) {
        // Center macro subjects in portrait and lift them above the copy.
        desiredTarget.x += .055 * heroWeight;
        desiredTarget.z -= .065 * heroWeight;
        const drillWeight = Math.max(0, 1 - Math.abs(position - 1.4) / .65);
        desiredTarget.y -= .14 * heroWeight + .28 * drillWeight;
        const wide = 1 - tracking;
        desiredEye.sub(desiredTarget).multiplyScalar(1 + wide * (1 / Math.max(aspect, .5) - 1)).add(desiredTarget);
      }
      view.subVectors(desiredTarget, desiredEye);
      right.crossVectors(view, up).normalize();
      const distance = view.length();
      desiredTarget.addScaledVector(right, Math.tan(pointerX * .1) * distance);
      desiredTarget.y += Math.tan(pointerY * .08) * distance;
      if (!painted) { camera.position.copy(desiredEye); look.copy(desiredTarget); }
      camera.position.set(
        MathUtils.damp(camera.position.x, desiredEye.x, 4, dt),
        MathUtils.damp(camera.position.y, desiredEye.y, 4, dt),
        MathUtils.damp(camera.position.z, desiredEye.z, 4, dt),
      );
      look.set(
        MathUtils.damp(look.x, desiredTarget.x, 4, dt),
        MathUtils.damp(look.y, desiredTarget.y, 4, dt),
        MathUtils.damp(look.z, desiredTarget.z, 4, dt),
      );
      camera.lookAt(look);
      camera.updateMatrixWorld();
      matchBall.material.uniforms.uKey.value.copy(key.position).transformDirection(camera.matrixWorldInverse);
      matchBall.material.uniforms.uFill.value.set(.8, .2, .4).transformDirection(camera.matrixWorldInverse);
      matchBall.material.uniforms.uUp.value.copy(up).transformDirection(camera.matrixWorldInverse);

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

    function kick(event: PointerEvent) {
      const target = event.target;
      if (!painted || closed || !visible || document.hidden || motion.matches || !event.isPrimary || event.button !== 0
        || !(target instanceof Element) || !story?.contains(target)
        || target.closest('a,button,input,select,textarea,label,summary,article,nav,details,[role="button"],.stadium-copy,.stadium-town-copy,.stadium-rating,.stadium-passport-card,.district-tile')) return;
      if (height3d > 0 || lift3d > 0) return;
      // Portrait hero framing leaves limited clearance below the sticky header.
      const bounceHeight = ballRadius * artisticScale * (aspect < 1 ? .35 : 1.8);
      lift3d = Math.sqrt(2 * 9.81 * modelScale * bounceHeight);
      element!.dataset.ballBouncing = "true";
    }

    async function load() {
      try {
        renderer = new WebGLRenderer({ canvas: element!, context: context! });
        renderer.toneMapping = ACESFilmicToneMapping;
        renderer.toneMappingExposure = .93;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = PCFShadowMap;
        renderer.shadowMap.autoUpdate = false;
        renderer.debug.onShaderError = () => { shaderFailed = true; };
        const pmrem = new PMREMGenerator(renderer);
        const room = new RoomEnvironment();
        try {
          environment = pmrem.fromScene(room, .04);
          scene.environment = environment.texture;
          scene.environmentIntensity = .4;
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
        if (bitmaps.size !== gltf.parser.json.images.length) throw new Error("Stadium textures missing");
        const bounds = new Box3().setFromObject(model);
        const center = bounds.getCenter(new Vector3());
        const size = bounds.getSize(new Vector3());
        const scale = 10 / Math.max(size.x, size.z);
        modelScale = scale;
        const stage = new Group();
        stage.scale.setScalar(scale);
        model.position.sub(new Vector3(center.x, bounds.min.y, center.z));
        model.traverse((object) => {
          if (object instanceof SpotLight) {
            // Source candela values refer to metres. Normalize and bound the
            // accents for the smaller scene, keeping the key as the only shadow.
            object.intensity = Math.min(object.intensity * scale * scale, 22);
            object.visible = object.name === "Spot" || object.name.replace(".", "") === "Spot002";
            object.distance = 12;
            object.castShadow = false;
          }
          if (object instanceof Mesh) {
            object.castShadow = !object.name.startsWith("sports-soccer-ball") && !object.parent?.name.startsWith("sports-soccer-ball");
            object.receiveShadow = true;
          }
        });
        stage.add(model);
        scene.add(stage);
        // Measure the animated mesh and turf after applying the stadium's world scale.
        stage.updateWorldMatrix(true, true);
        ball = model.getObjectByName("sports-soccer-ball");
        if (!ball) throw new Error("Stadium football missing");
        authoredPosition.copy(ball.position);
        authoredScale.copy(ball.scale);
        const ballSize = new Box3().setFromObject(ball).getSize(new Vector3());
        ballRadius = Math.max(ballSize.x, ballSize.y, ballSize.z) / 2;
        ball.traverse((object) => { if (object instanceof Mesh) object.visible = false; });
        // The first stadium_pitch primitive is the turf surface in this bundled GLB.
        const pitch = model.getObjectByName("stadium_pitch");
        let turf: Mesh | undefined;
        pitch?.traverse((object) => { if (!turf && object instanceof Mesh) turf = object; });
        if (!turf) throw new Error("Stadium turf missing");
        groundY = new Box3().setFromObject(turf).max.y;
        grass = createGrass(ball.getWorldPosition(ballPosition), groundY, modelScale);
        scene.add(grass);
        renderer.shadowMap.needsUpdate = true;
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
    window.addEventListener("pointerdown", kick, { passive: true });
    document.addEventListener("visibilitychange", resume);
    element.addEventListener("webglcontextlost", fail);
    void load();
    return () => {
      intersection.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("pointerdown", kick);
      document.removeEventListener("visibilitychange", resume);
      element.removeEventListener("webglcontextlost", fail);
      release();
    };
  }, [chapter, hub, onMode]);

  return <canvas ref={canvas} className="stadium-webgl-canvas" aria-hidden="true" />;
}
