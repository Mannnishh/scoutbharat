import { Color, ConeGeometry, InstancedMesh, MeshLambertMaterial, Object3D, SRGBColorSpace, type Vector3 } from "three";

export function createGrass(center: Vector3, groundY: number, modelScale: number) {
  const height = .04 * modelScale;
  const blade = new ConeGeometry(.006 * modelScale, height, 3, 1, true);
  blade.translate(0, height / 2, 0);
  const grass = new InstancedMesh(blade, new MeshLambertMaterial({ color: 0xffffff }), 1800);
  const item = new Object3D();
  const colour = new Color();
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const radius = 2.6 * modelScale;
  for (let index = 0; index < grass.count; index++) {
    const distance = Math.sqrt(random()) * radius;
    const angle = random() * Math.PI * 2;
    item.position.set(center.x + Math.cos(angle) * distance, groundY, center.z + Math.sin(angle) * distance);
    item.rotation.set((random() - .5) * .5, random() * Math.PI * 2, (random() - .5) * .5);
    item.scale.setScalar((.65 + random() * .6) * (1 - .4 * (distance / radius) ** 3));
    item.updateMatrix();
    grass.setMatrixAt(index, item.matrix);
    grass.setColorAt(index, colour.setHSL(.28 + random() * .05, .26 + random() * .10, .37 + random() * .08, SRGBColorSpace));
  }
  grass.instanceMatrix.needsUpdate = true;
  if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  grass.computeBoundingSphere();
  grass.receiveShadow = true;
  grass.castShadow = false;
  return grass;
}
