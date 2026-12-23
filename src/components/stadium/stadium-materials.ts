import { ShaderMaterial, Vector3 } from "three";

export function matchBallMaterial() {
  const p = (1 + Math.sqrt(5)) / 2;
  const panelAxes = [[0, 1, p], [0, -1, p], [0, 1, -p], [0, -1, -p], [1, p, 0], [-1, p, 0],
    [1, -p, 0], [-1, -p, 0], [p, 0, 1], [-p, 0, 1], [p, 0, -1], [-p, 0, -1]];
  return new ShaderMaterial({
    uniforms: {
      uPanels: { value: panelAxes.map(([x, y, z]) => new Vector3(x, y, z).normalize()) },
      uKey: { value: new Vector3() },
      uFill: { value: new Vector3() },
      uUp: { value: new Vector3() },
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
      uniform vec3 uPanels[12], uKey, uFill, uUp;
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
        float groove = max(join, 1. - smoothstep(0., .006, abs(closest - .922)));
        float thread = fract((local.x + local.y - local.z) * 34.);
        float stitch = (1. - smoothstep(0., .012, abs(closest - next - .07)))
          * smoothstep(.3, .42, thread) * (1. - smoothstep(.85, 1., thread)) * (1. - pentagon);
        vec3 pebble = floor(local * 160.);
        float detail = 1. - smoothstep(.8, 2.5, length(fwidth(local * 160.)));
        float leather = grain(pebble);
        vec3 normal = normalize(vNormal + .065 * detail * (vec3(leather, grain(pebble + 1.3), grain(pebble + 2.7)) - .5));
        // Bend the view-space normal into the groove to reveal raised leather edges.
        normal = normalize(normal - vec3(dFdx(groove), dFdy(groove), 0.) * .45);
        float a = sin(local.x * 5. + sin(local.y * 4. + local.z * 3.) * 1.6);
        float b = sin(local.y * 6. - local.z * 4. + sin(local.x * 3.) * 1.4);
        float c = sin(local.z * 5. + local.x * 4. + sin(local.y * 5.) * 1.5);
        vec3 colour = mix(vec3(.93, .91, .86), vec3(.62, .1, .1), smoothstep(.5, .59, a) * (1. - smoothstep(.8, .9, a)));
        colour = mix(colour, vec3(.1, .4, .24), smoothstep(.58, .68, b) * (1. - smoothstep(.84, .92, b)));
        colour = mix(colour, vec3(.12, .2, .5), smoothstep(.60, .69, c) * (1. - smoothstep(.86, .93, c)));
        float trim = 1. - smoothstep(0., .029, abs(a - .5));
        colour = mix(colour, vec3(.82, .64, .28), trim * .78);
        float dirt = smoothstep(.56, .78, grain(floor(local * 38.)) * grain(floor(local * 17.) + 3.));
        // The restored pigment swatches are authored in sRGB. Light the leather in linear space.
        colour = sRGBTransferEOTF(vec4(mix(colour, vec3(.36, .31, .23), dirt * .32), 1.)).rgb
          * (1. - .62 * seam) * mix(1., .94 + .06 * leather, detail)
          * (1. - .35 * stitch);
        vec3 eye = normalize(vView), light = normalize(uKey), fill = normalize(uFill);
        vec3 halfAngle = normalize(light + eye);
        float specular = pow(max(dot(normal, halfAngle), 0.), 106.) * (1. - .4 * seam);
        float rim = pow(1. - max(dot(normal, eye), 0.), 3.);
        vec3 result = colour * (.15 + 1.03 * max(dot(normal, light) * .8 + .2, 0.)
          + max(dot(normal, fill), 0.) * vec3(.25, .19, .12))
          + (.86 * specular + .09 * pow(max(dot(normal, halfAngle), 0.), 9.)) * vec3(1., .96, .88)
          + rim * vec3(.75, .85, 1.) * .26;
        vec3 mirror = reflect(-eye, normal);
        result += colour * vec3(.05, .17, .06) * max(-dot(normal, uUp), 0.);
        result += (pow(max(dot(mirror, light), 0.), 160.) * .55
          + .3 * pow(max(dot(mirror, fill), 0.), 120.)) * vec3(.9, .95, 1.);
        result *= 1. - .3 * groove * (1. - pentagon);
        gl_FragColor = vec4(result, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
