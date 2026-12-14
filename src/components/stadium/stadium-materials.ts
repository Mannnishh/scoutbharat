import { CanvasTexture, RepeatWrapping, SRGBColorSpace, ShaderMaterial, Vector3 } from "three";

export function paintedTexture(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Stadium texture canvas is unavailable");
  paint(context);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function radialTexture(bokeh = false) {
  return paintedTexture(64, 64, (context) => {
    const halo = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    halo.addColorStop(0, bokeh ? "#ffffff55" : "#ffffff");
    halo.addColorStop(bokeh ? .81 : .28, bokeh ? "#ffffff89" : "#ffffff61");
    halo.addColorStop(1, "#ffffff00");
    context.fillStyle = halo;
    context.fillRect(0, 0, 64, 64);
  });
}

export function pitchTexture() {
  const width = 1024;
  const height = 640;
  function paint(context: CanvasRenderingContext2D, grass?: HTMLImageElement) {
    context.fillStyle = "#2d5c2c";
    context.fillRect(0, 0, width, height);
    const tile = grass && context.createPattern(grass, "repeat");
    if (tile && grass) {
      tile.setTransform(new DOMMatrix().scale(170 / grass.naturalWidth));
      context.globalAlpha = .85;
      context.fillStyle = tile;
      context.fillRect(0, 0, width, height);
      context.globalAlpha = 1;
    }
    for (let x = 0; x < width; x += 64) {
      context.fillStyle = x % 128 ? "#ffffff0c" : "#030d0329";
      context.fillRect(x, 0, 64, height);
    }
    context.strokeStyle = "#e8efdbde";
    context.lineWidth = 4;
    context.strokeRect(40, 40, 944, 560);
    context.strokeRect(40, 170, 150, 300);
    context.strokeRect(834, 170, 150, 300);
    context.strokeRect(40, 250, 60, 140);
    context.strokeRect(924, 250, 60, 140);
    context.beginPath();
    context.moveTo(512, 40);
    context.lineTo(512, 600);
    context.moveTo(592, 320);
    context.arc(512, 320, 80, 0, Math.PI * 2);
    context.stroke();
    const shade = context.createRadialGradient(512, 320, 90, 512, 320, 570);
    shade.addColorStop(0, "#fff3d319");
    shade.addColorStop(1, "#040d094a");
    context.fillStyle = shade;
    context.fillRect(0, 0, width, height);
  }
  const texture = paintedTexture(width, height, paint);
  const turf = new Image();
  turf.onload = () => {
    const context = (texture.image as HTMLCanvasElement).getContext("2d");
    if (!context) return;
    paint(context, turf);
    texture.needsUpdate = true;
  };
  turf.src = "/textures/turf.jpg";
  return { texture, release: () => { turf.onload = null; } };
}

export function stadiumTextures() {
  const crowd = paintedTexture(1024, 128, (context) => {
    context.fillStyle = "#131922";
    context.fillRect(0, 0, 1024, 128);
    const colours = ["#74849e66", "#5a698266", "#aa967c52", "#8c96a85a", "#c8cdd748"];
    for (let index = 0; index < 2600; index++) {
      context.fillStyle = index % 46 === 0 ? "#fff6d8" : colours[index % colours.length];
      context.fillRect((index * 683 % 2671) / 2671 * 1024, (index * 433 % 2621) / 2621 * 125, 2, 2);
    }
    context.fillStyle = "#05090fb8";
    for (let y = 0; y < 128; y += 16) context.fillRect(0, y, 1024, 3);
  });
  crowd.wrapS = RepeatWrapping;
  crowd.repeat.set(3, 1);

  const lamps = paintedTexture(128, 96, (context) => {
    context.fillStyle = "#303932";
    context.fillRect(0, 0, 128, 96);
    context.fillStyle = "#fff6db";
    for (let column = 0; column < 6; column++) {
      for (let row = 0; row < 4; row++) {
        context.beginPath();
        context.arc(11 + column * 21, 12 + row * 24, 7.5, 0, 2 * Math.PI);
        context.fill();
      }
    }
  });
  const net = paintedTexture(64, 64, (context) => {
    context.strokeStyle = "#e3ede0c4";
    context.lineWidth = 2.5;
    context.strokeRect(0, 0, 64, 64);
  });
  net.wrapS = net.wrapT = RepeatWrapping;

  const hoarding = paintedTexture(1024, 64, (context) => {
    const strip = context.createLinearGradient(0, 0, 1024, 0);
    strip.addColorStop(0, "#e4e9f1");
    strip.addColorStop(.26, "#b6c6dc");
    strip.addColorStop(.61, "#d6f6a6");
    strip.addColorStop(1, "#e4e9f1");
    context.fillStyle = strip;
    context.fillRect(0, 0, 1024, 64);
    context.font = "800 35px Arial, sans-serif";
    context.fillStyle = "#122222";
    context.textBaseline = "middle";
    for (let x = 16; x < 1024; x += 256) context.fillText("SCOUTBHARAT", x, 33, 222);
  });
  hoarding.wrapS = RepeatWrapping;
  hoarding.repeat.set(2, 1);
  return { crowd, lamps, net, hoarding };
}

export function matchBallMaterial() {
  const p = (1 + Math.sqrt(5)) / 2;
  const panelAxes = [[0, 1, p], [0, -1, p], [0, 1, -p], [0, -1, -p], [1, p, 0], [-1, p, 0],
    [1, -p, 0], [-1, -p, 0], [p, 0, 1], [-p, 0, 1], [p, 0, -1], [-p, 0, -1]];
  return new ShaderMaterial({
    uniforms: {
      uPanels: { value: panelAxes.map(([x, y, z]) => new Vector3(x, y, z).normalize()) },
      uKey: { value: new Vector3() },
      uFill: { value: new Vector3() },
    },
    vertexShader: `
      varying vec3 vLocal, vNormal, vView;
      void main() {
        vLocal = position;
        vNormal = normalize(normalMatrix * normal);
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        vView = -eye.xyz;
        gl_Position = projectionMatrix * eye;
      }
    `,
    fragmentShader: `
      uniform vec3 uPanels[12], uKey, uFill;
      varying vec3 vLocal, vNormal, vView;

      float grain(vec3 point) {
        return fract(sin(dot(point, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      }

      void main() {
        vec3 local = normalize(vLocal);
        float closest = -1., next = -1.;
        for (int i = 0; i < 12; ++i) {
          float distance = dot(local, uPanels[i]);
          if (distance > closest) { next = closest; closest = distance; }
          else { next = max(next, distance); }
        }
        float pentagon = smoothstep(.918, .926, closest);
        float join = 1. - smoothstep(0., .055, closest - next);
        float edge = smoothstep(.891, .918, closest);
        float seam = max(.9 * join, .8 * edge) * (1. - pentagon);
        vec3 pebble = floor(local * 220.);
        float leather = grain(pebble);
        vec3 normal = normalize(vNormal + .105 * (vec3(leather, grain(pebble + 1.3), grain(pebble + 2.7)) - .5));
        float a = sin(local.x * 5. + sin(local.y * 4. + local.z * 3.) * 1.6);
        float b = sin(local.y * 6. - local.z * 4. + sin(local.x * 3.) * 1.4);
        float c = sin(local.z * 5. + local.x * 4. + sin(local.y * 5.) * 1.5);
        vec3 colour = mix(vec3(.93, .91, .86), vec3(.62, .1, .1), smoothstep(.5, .59, a) * (1. - smoothstep(.8, .9, a)));
        colour = mix(colour, vec3(.1, .4, .24), smoothstep(.58, .68, b) * (1. - smoothstep(.84, .92, b)));
        colour = mix(colour, vec3(.12, .2, .5), smoothstep(.60, .69, c) * (1. - smoothstep(.86, .93, c)));
        float trim = 1. - smoothstep(0., .029, abs(a - .5));
        colour = mix(colour, vec3(.82, .64, .28), trim * .78);
        float dirt = smoothstep(.56, .78, grain(floor(local * 38.)) * grain(floor(local * 17.) + 3.));
        colour = mix(colour, vec3(.36, .31, .23), dirt * .6) * (1. - .62 * seam) * (.92 + .08 * leather);
        vec3 eye = normalize(vView), light = normalize(uKey), fill = normalize(uFill);
        vec3 halfAngle = normalize(light + eye);
        float specular = pow(max(dot(normal, halfAngle), 0.), 106.) * (1. - .4 * seam);
        float rim = pow(1. - max(dot(normal, eye), 0.), 3.);
        vec3 result = colour * (.09 + 1.03 * max(dot(normal, light) * .8 + .2, 0.)
          + max(dot(normal, fill), 0.) * vec3(.25, .19, .12))
          + (.86 * specular + .09 * pow(max(dot(normal, halfAngle), 0.), 9.)) * vec3(1., .96, .88)
          + rim * vec3(.75, .85, 1.) * .26;
        gl_FragColor = vec4(result, 1.);
      }
    `,
  });
}
