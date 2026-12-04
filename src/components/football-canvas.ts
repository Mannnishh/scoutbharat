type Vector = readonly [number, number, number];
type Panel = { vertices: Vector[]; normal: Vector; pentagon: boolean };

const phi = (1 + Math.sqrt(5)) / 2;
const corners: Vector[] = [[0, 1, phi], [0, -1, phi], [0, 1, -phi], [0, -1, -phi],
  [1, phi, 0], [-1, phi, 0], [1, -phi, 0], [-1, -phi, 0], [phi, 0, 1], [phi, 0, -1], [-phi, 0, 1], [-phi, 0, -1]];
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normal = (a: Vector): Vector => {
  const length = Math.hypot(...a);
  return [a[0] / length, a[1] / length, a[2] / length];
};
const across = (a: Vector, b: Vector, fraction: number): Vector =>
  [a[0] + (b[0] - a[0]) * fraction, a[1] + (b[1] - a[1]) * fraction, a[2] + (b[2] - a[2]) * fraction];
const distance = (a: Vector, b: Vector) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function buildPanels(): Panel[] {
  const panels: Panel[] = [];
  function face(points: Vector[], pentagon: boolean) {
    const axis = normal(points.reduce<Vector>((sum, point) => [sum[0] + point[0], sum[1] + point[1], sum[2] + point[2]], [0, 0, 0]));
    const right = normal(cross(Math.abs(axis[1]) < .92 ? [0, 1, 0] : [1, 0, 0], axis));
    const up = cross(axis, right);
    const angle = (point: Vector) => Math.atan2(dot(up, point), dot(right, point));
    panels.push({ vertices: points.map(normal).sort((a, b) => angle(a) - angle(b)), normal: axis, pentagon });
  }
  for (const [index, vertex] of corners.entries()) {
    const neighbours = corners.filter((corner) => Math.abs(distance(vertex, corner) - 2) < .001);
    face(neighbours.map((corner) => across(vertex, corner, 1 / 3)), true);
    for (const [bIndex, b] of corners.entries()) {
      if (bIndex <= index || !neighbours.includes(b)) continue;
      for (const [cIndex, c] of corners.entries()) {
        if (cIndex <= bIndex || !neighbours.includes(c) || Math.abs(distance(b, c) - 2) >= .001) continue;
        face([across(vertex, b, 1 / 3), across(b, vertex, 1 / 3), across(b, c, 1 / 3),
          across(c, b, 1 / 3), across(c, vertex, 1 / 3), across(vertex, c, 1 / 3)], false);
      }
    }
  }
  return panels;
}

const panels = buildPanels();

export function canvasSurface(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  const { width, height } = canvas.getBoundingClientRect();
  if (!context || width < 1 || height < 1) return null;
  const scale = Math.min(window.devicePixelRatio || 1, 1.6);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.scale(scale, scale);
  return { context, width, height };
}

export function drawFootball(context: CanvasRenderingContext2D, x: number, y: number, radius: number, turn: number) {
  const c = Math.cos(turn), s = Math.sin(turn);
  const tilt = .34, tc = Math.cos(tilt), ts = Math.sin(tilt);
  const rotate = ([vx, vy, vz]: Vector): Vector => {
    const z = vz * c - vx * s;
    return [vx * c + vz * s, vy * tc - z * ts, vy * ts + z * tc];
  };
  const light = normal([-.46, .6, .72]);
  context.save();
  context.translate(x, y);
  context.beginPath();
  context.arc(0, 0, radius, 0, 2 * Math.PI);
  context.fillStyle = "#5d624e";
  context.fill();
  context.clip();
  const faces = panels.map((panel) => ({ panel, direction: rotate(panel.normal) }))
    .filter(({ direction }) => direction[2] > -.12).sort((a, b) => a.direction[2] - b.direction[2]);
  for (const { panel, direction } of faces) {
    const brightness = Math.max(0, dot(light, direction));
    const value = Math.round(panel.pentagon ? 21 + brightness * 39 : 109 + brightness * 127);
    context.beginPath();
    for (const [index, point] of panel.vertices.entries()) {
      const next = panel.vertices[(index + 1) % panel.vertices.length];
      for (let step = 0; step < 6; step++) {
        const [px, py] = rotate(normal(across(point, next, step / 6)));
        if (index === 0 && step === 0) context.moveTo(px * radius, -py * radius);
        else context.lineTo(px * radius, -py * radius);
      }
    }
    context.closePath();
    context.fillStyle = panel.pentagon ? `rgb(${value - 7}, ${value}, ${value - 6})`
      : `rgb(${value + 5}, ${value}, ${value - 14})`;
    context.fill();
    context.strokeStyle = "#151e17";
    context.lineWidth = Math.max(.7, radius * .014);
    context.stroke();
  }
  const volume = context.createRadialGradient(-radius * .3, -radius * .48, 0, radius * .19, radius * .12, radius * 1.1);
  volume.addColorStop(0, "#fff0c95c");
  volume.addColorStop(.58, "#09120800");
  volume.addColorStop(1, "#030805eb");
  context.fillStyle = volume;
  context.fillRect(-radius, -radius, radius * 2, radius * 2);
  context.restore();
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  context.lineWidth = 1.1;
  const rim = context.createLinearGradient(x - radius, y - radius, x + radius, y + radius);
  rim.addColorStop(0, "#fff1bec7");
  rim.addColorStop(.4, "#9bca9a55");
  rim.addColorStop(1, "#12251b");
  context.strokeStyle = rim;
  context.stroke();
}
