import {
  AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry,
  DoubleSide, DirectionalLight, FogExp2, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, PointLight, Scene,
  SphereGeometry, Sprite, SpriteMaterial, Texture, Vector3,
} from "three";
import { matchBallMaterial, pitchTexture, radialTexture, stadiumTextures } from "./stadium-materials";

const ground = -1.6;
const lightLocations = [[-15, -26], [15, -26], [-30, -6], [30, -6], [-30, 16], [30, 16]];

function addPitch(scene: Scene, anisotropy: number, textures: ReturnType<typeof stadiumTextures>) {
  const turf = pitchTexture();
  turf.texture.anisotropy = anisotropy;
  const pitch = new Mesh(new PlaneGeometry(34, 21.25), new MeshLambertMaterial({ map: turf.texture }));
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = ground;
  pitch.receiveShadow = true;
  scene.add(pitch);
  const apron = new Mesh(new PlaneGeometry(120, 120), new MeshBasicMaterial({ color: 0x0e1f15 }));
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = ground - .02;
  scene.add(apron);
  const stands = new Mesh(new CylinderGeometry(58, 44, 16, 56, 1, true),
    new MeshBasicMaterial({ map: textures.crowd, side: BackSide, fog: false }));
  stands.position.y = 6;
  scene.add(stands);

  const led = new MeshBasicMaterial({ map: textures.hoarding, side: DoubleSide });
  for (const [x, z, rotation, width] of [[0, -11.2, 0, 34], [0, 11.2, Math.PI, 34],
    [-19, 0, Math.PI / 2, 22], [19, 0, -Math.PI / 2, 22]]) {
    const board = new Mesh(new PlaneGeometry(width, .85), led);
    board.position.set(x, ground + .425, z);
    board.rotation.y = rotation;
    scene.add(board);
  }
  return turf.release;
}

function addFloodlights(scene: Scene, bulbs: Texture, halo: Texture) {
  const poleGeometry = new CylinderGeometry(.32, .54, 22, 8);
  const poleMaterial = new MeshStandardMaterial({ color: 0x444b47, roughness: .5, metalness: .3 });
  const bulbGeometry = new BoxGeometry(6, 4, .35);
  const bulbMaterial = new MeshBasicMaterial({ map: bulbs });
  const glows: { sprite: Sprite; brightness: number }[] = [];
  const beams: MeshBasicMaterial[] = [];
  lightLocations.forEach(([x, z], index) => {
    const pole = new Mesh(poleGeometry, poleMaterial);
    pole.position.set(x, ground + 11, z);
    scene.add(pole);
    const lamp = new Mesh(bulbGeometry, bulbMaterial);
    lamp.position.set(x, 21, z);
    lamp.lookAt(0, ground, 0);
    scene.add(lamp);

    const beamLength = Math.hypot(x, 21 - ground, z);
    const cone = new ConeGeometry(9, beamLength, 24, 1, true);
    cone.translate(0, -beamLength / 2, 0);
    cone.rotateX(-Math.PI / 2);
    const colour = index % 2 ? 0xffe2ac : 0xb8d2ff;
    const beam = new MeshBasicMaterial({ color: colour, transparent: true, opacity: .018, side: DoubleSide,
      blending: AdditiveBlending, depthWrite: false });
    const shaft = new Mesh(cone, beam);
    shaft.position.copy(lamp.position);
    shaft.lookAt(0, ground, 0);
    scene.add(shaft);
    beams.push(beam);

    for (const [width, height, brightness] of [[25, 25, .88], [69, 1.55, .46]]) {
      const sprite = new Sprite(new SpriteMaterial({ map: halo, color: colour, transparent: true,
        blending: AdditiveBlending, depthWrite: false, fog: false }));
      sprite.position.copy(lamp.position);
      sprite.scale.set(width, height, 1);
      scene.add(sprite);
      glows.push({ sprite, brightness });
    }
  });
  return { glows, beams };
}

function addGoalsAndFlags(scene: Scene, mesh: Texture) {
  const paint = new MeshStandardMaterial({ color: 0xf2f0e6, roughness: .4 });
  function cage() {
    const goal = new Group();
    function post(radius: number, height: number, y: number, z: number) {
      const frame = new Mesh(new CylinderGeometry(radius, radius, height, 10), paint);
      frame.position.set(0, y, z);
      frame.castShadow = true;
      goal.add(frame);
      return frame;
    }
    function net(width: number, height: number, subdivisions = 1) {
      const pattern = mesh.clone();
      pattern.repeat.set(width * 3, height * 3);
      const side = new Mesh(new PlaneGeometry(width, height, subdivisions, subdivisions),
        new MeshBasicMaterial({ map: pattern, transparent: true, opacity: .58, side: DoubleSide, depthWrite: false }));
      goal.add(side);
      return side;
    }
    for (const z of [-4.5, 4.5]) {
      post(.09, 3.7, 1.85, z);
      const brace = post(.045, 3.9, 1.62, z);
      brace.position.x = -2.4;
      brace.rotation.z = .21;
      net(2.5, 3.65).position.set(-1.25, 1.82, z);
    }
    post(.09, 9.15, 3.7, 0).rotation.x = Math.PI / 2;
    const back = net(9, 3.7, 18);
    back.position.set(-2.5, 1.85, 0);
    back.rotation.y = Math.PI / 2;
    const roof = net(9, 2.5);
    roof.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    roof.position.set(-1.25, 3.7, 0);
    return { goal, back };
  }
  const goalA = cage();
  const goalB = cage();
  goalA.goal.position.set(-15.7, ground, 0);
  goalB.goal.position.set(15.7, ground, 0);
  goalB.goal.rotation.y = Math.PI;
  scene.add(goalA.goal, goalB.goal);
  const poleGeometry = new CylinderGeometry(.045, .045, 2.6, 8);
  const flags = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => {
    const pole = new Mesh(poleGeometry, paint);
    pole.position.set(x * 15.67, ground + 1.3, z * 9.3);
    scene.add(pole);
    const cloth = new PlaneGeometry(1.17, .72, 12, 1);
    cloth.translate(.585, 0, 0);
    const flag = new Mesh(cloth, new MeshBasicMaterial({ color: x * z > 0 ? 0xe9b04b : 0xd6f6a6, side: DoubleSide }));
    flag.position.copy(pole.position).y += 1.16;
    scene.add(flag);
    return { positions: cloth.getAttribute("position"), rest: Float32Array.from(cloth.getAttribute("position").array) };
  });
  mesh.dispose();
  return { backNet: goalA.back.geometry.getAttribute("position"), flags };
}

function addTrainingEquipment(scene: Scene, ball: Mesh<SphereGeometry, ReturnType<typeof matchBallMaterial>>) {
  const cone = new ConeGeometry(.17, .42, 16);
  const cones = [0xe8742c, 0xd9e83a].map((colour) => new MeshStandardMaterial({
    color: colour, emissive: colour, emissiveIntensity: .06, roughness: .6,
  }));
  for (let index = 0; index < 8; index++) {
    const marker = new Mesh(cone, cones[index % 2]);
    marker.position.set(-7.5 - index, ground + .21, 1.8 + Math.sin(index * 1.4) * .5);
    marker.castShadow = true;
    scene.add(marker);
  }
  const ladder = new MeshStandardMaterial({ color: 0xe6d94a, roughness: .6 });
  const rung = new BoxGeometry(.065, .025, .72);
  const rail = new BoxGeometry(4.6, .025, .06);
  for (const z of [-2.2, -2.9]) {
    const strip = new Mesh(rail, ladder);
    strip.position.set(-6, ground + .02, z);
    scene.add(strip);
  }
  for (let index = 0; index < 10; index++) {
    const strip = new Mesh(rung, ladder);
    strip.position.set(-8.25 + index * .5, ground + .02, -2.55);
    scene.add(strip);
  }
  for (const [x, z] of [[13.6, -7.4], [13.1, -8.1], [13.7, -8.6]]) {
    const spare = new Mesh(ball.geometry, ball.material);
    spare.scale.setScalar(.3);
    spare.position.set(x, ground + .3, z);
    spare.castShadow = true;
    scene.add(spare);
  }
}

export function createStadium(anisotropy: number) {
  const scene = new Scene();
  scene.background = new Color(0x0a1019);
  scene.fog = new FogExp2(0x0a1019, .017);
  const camera = new PerspectiveCamera(38, 1, .1, 200);
  scene.add(camera);
  const ambient = new HemisphereLight(0xa9c0ff, 0x1a4a2c, .9);
  const key = new DirectionalLight(0xfff1d6, 1.7);
  key.position.set(-10, 20, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -24, right: 24, top: 16, bottom: -16, near: 1, far: 60 });
  key.shadow.bias = -.0004;
  scene.add(ambient, key);
  for (const [x, z, colour] of [[-12, 12, 0x9bb4d6], [12, -12, 0xfff0d8]]) {
    const light = new PointLight(colour, .65, 34);
    light.position.set(x, 3, z);
    scene.add(light);
  }
  const textures = stadiumTextures();
  const releaseTurf = addPitch(scene, anisotropy, textures);
  const halo = radialTexture();
  const bokeh = radialTexture(true);
  const lighting = addFloodlights(scene, textures.lamps, halo);
  const nets = addGoalsAndFlags(scene, textures.net);

  const ball = new Mesh(new SphereGeometry(1, 64, 40), matchBallMaterial());
  ball.castShadow = true;
  scene.add(ball);
  addTrainingEquipment(scene, ball);
  const shadow = new Mesh(new PlaneGeometry(3.4, 3.4), new MeshBasicMaterial({
    map: halo, color: 0x050805, transparent: true, depthWrite: false, opacity: .6,
  }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);
  for (let index = 0; index < 16; index++) {
    const disc = new Sprite(new SpriteMaterial({ map: bokeh, color: index % 2 ? 0xffe9bd : 0xdce8ff,
      transparent: true, opacity: .035 + (index % 5) * .014, depthWrite: false, fog: false, blending: AdditiveBlending }));
    const z = -8 - (index * 3 % 7);
    disc.position.set(((index * 11 % 17) / 16 - .5) * -z * 1.4, 1 + (index * 5 % 17) / 5, z);
    disc.scale.setScalar(.75 + (index * 7 % 17) / 7);
    camera.add(disc);
  }
  const trail = Array.from({ length: 16 }, () => {
    const streak = new Sprite(new SpriteMaterial({ map: halo, color: 0xffefc4, transparent: true,
      opacity: 0, depthWrite: false, blending: AdditiveBlending }));
    streak.visible = false;
    scene.add(streak);
    return streak;
  });
  const dustGeometry = new BufferGeometry();
  const particles = new Float32Array(420 * 3);
  for (let index = 0; index < 420; index++) {
    particles[index * 3] = ((index * 313 % 421) / 421 - .5) * 70;
    particles[index * 3 + 1] = (index * 151 % 431) / 431 * 16 + ground;
    particles[index * 3 + 2] = ((index * 197 % 443) / 443 - .5) * 45;
  }
  dustGeometry.setAttribute("position", new BufferAttribute(particles, 3));
  const dust = new Points(dustGeometry, new PointsMaterial({ map: halo, color: 0xffefca, size: .135, transparent: true,
    opacity: .55, depthWrite: false, blending: AdditiveBlending }));
  scene.add(dust);
  return { scene, camera, ambient, key, ...lighting, ...nets, hoarding: textures.hoarding, ball, shadow, trail, dust, releaseTurf };
}

export function disposeStadium(scene: Scene) {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<MeshBasicMaterial | MeshStandardMaterial | MeshLambertMaterial | SpriteMaterial | PointsMaterial | ReturnType<typeof matchBallMaterial>>();
  const textures = new Set<Texture>();
  scene.traverse((object) => {
    if (!(object instanceof Mesh || object instanceof Points || object instanceof Sprite)) return;
    // Sprite geometry is a Three.js global shared with other renderers.
    if (!(object instanceof Sprite)) geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      if ("map" in material && material.map instanceof Texture) textures.add(material.map);
    }
  });
  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
  geometries.forEach((geometry) => geometry.dispose());
  scene.clear();
}

export const groundOffset = ground;
export const ballSpinAxes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)] as const;
