import * as THREE from 'three';

// The living background: slow haze, twinkling stars and the occasional meteor.
// Everything here moves on its own; the morphing particle field sits in front of it.

const additive = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending };

const HAZE = /* glsl */ `
  uniform float uTime, uScroll, uFade;
  uniform vec2 uRes;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { return 0.55 * noise(p) + 0.29 * noise(p * 2.1 + 3.7) + 0.16 * noise(p * 4.3 + 9.1); }
  void main() {
    vec2 p = gl_FragCoord.xy / uRes.y * 1.7 + vec2(0.0, -uScroll * 0.35);
    float warp = fbm(p + uTime * 0.03);
    float n = fbm(p * 1.2 + vec2(warp * 1.9 - uTime * 0.035, warp * 1.3));
    float cloud = smoothstep(0.3, 1.0, n);
    float warm = smoothstep(0.6, 0.85, warp);
    vec3 col = mix(vec3(0.2, 0.22, 0.26), vec3(0.4, 0.16, 0.08), warm * 0.7) * cloud * cloud * 0.55;
    col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0;
    gl_FragColor = vec4(max(col, 0.0) * uFade, 1.0);
  }
`;

export function createBackdrop({ small }) {
  const group = new THREE.Group();
  const time = { value: 0 };
  const scroll = { value: 0 };
  const fade = { value: 0 };

  const hazeUniforms = { uTime: time, uScroll: scroll, uFade: fade, uRes: { value: new THREE.Vector2(1, 1) } };
  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      ...additive,
      uniforms: hazeUniforms,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: HAZE,
    }),
  );
  haze.frustumCulled = false;
  haze.renderOrder = -3;

  // Stars: x and y in clip space, z = depth, w = phase
  const n = small ? 260 : 620;
  const data = new Float32Array(n * 4).map(() => Math.random());
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  starGeo.setAttribute('star', new THREE.BufferAttribute(data, 4));
  const starUniforms = { uTime: time, uScroll: scroll, uFade: fade, uPx: { value: 1 }, uPointer: { value: new THREE.Vector2() }, uEye: { value: new THREE.Vector2() } };
  const stars = new THREE.Points(starGeo, new THREE.ShaderMaterial({
    ...additive,
    uniforms: starUniforms,
    vertexShader: /* glsl */ `
      attribute vec4 star;
      uniform float uTime, uScroll, uPx, uFade;
      uniform vec2 uPointer, uEye;
      varying float vA;
      void main() {
        float near = star.z * star.z;
        vec2 p = star.xy + vec2(uTime * 0.0016, uScroll * 0.16) * (0.25 + near) + uEye * (0.04 + 0.1 * near);
        p = fract(p) * 2.1 - 1.05 - uPointer * 0.03 * (0.3 + near);
        float tw = 0.5 + 0.5 * sin(uTime * (0.6 + star.w * 2.2) + star.w * 40.0);
        vA = (0.22 + 0.6 * near) * (0.35 + 0.65 * tw * tw) * uFade;
        gl_Position = vec4(p, 0.0, 1.0);
        gl_PointSize = (1.5 + 2.4 * near) * uPx;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)) * vA;
        gl_FragColor = vec4(vec3(0.85, 0.91, 1.0) * a, a);
      }
    `,
  }));
  stars.frustumCulled = false;
  stars.renderOrder = -2;
  group.add(haze, stars);

  const meteors = Array.from({ length: small ? 1 : 2 }, (_, i) => {
    const uniforms = { uA: { value: 0 } };
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0),
      new THREE.ShaderMaterial({
        ...additive,
        uniforms,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform float uA;
          void main() {
            float a = pow(vUv.x, 3.0) * smoothstep(0.5, 0.0, abs(vUv.y - 0.5)) * uA;
            gl_FragColor = vec4(mix(vec3(1.0, 0.42, 0.2), vec3(1.0), vUv.x) * a, a);
          }
        `,
      }),
    );
    mesh.visible = false;
    mesh.renderOrder = -1;
    group.add(mesh);
    return { mesh, uniforms, wait: 2.6 + i * 4, t: 0, life: 1, from: [0, 0], angle: 0, reach: 1 };
  });

  return {
    group,
    resize(w, h, dpr) {
      hazeUniforms.uRes.value.set(w * dpr, h * dpr);
      starUniforms.uPx.value = dpr;
    },
    update(dt, { clock, page, intro, pointer, eye, halfW, halfH }) {
      time.value = clock;
      scroll.value = page;
      fade.value = intro;
      starUniforms.uPointer.value.set(pointer.x, -pointer.y);
      starUniforms.uEye.value.set(-eye.az, -eye.el);
      for (const m of meteors) {
        if (m.wait > 0) {
          m.wait -= dt;
          if (m.wait > 0) continue;
          m.t = 0;
          m.life = 0.9 + Math.random() * 0.7;
          m.angle = Math.PI + 0.35 + Math.random() * 0.35;
          m.reach = halfW * (0.9 + Math.random() * 0.8);
          m.from = [halfW * (Math.random() * 1.5 - 0.1), halfH * (0.55 + Math.random() * 0.6)];
          m.mesh.rotation.z = m.angle;
          m.mesh.visible = true;
        }
        m.t += dt / m.life;
        if (m.t >= 1) {
          m.mesh.visible = false;
          m.wait = 3 + Math.random() * 6;
          continue;
        }
        const d = m.reach * m.t;
        m.mesh.position.set(m.from[0] + Math.cos(m.angle) * d, m.from[1] + Math.sin(m.angle) * d, 0);
        m.mesh.scale.set(0.5 + 1.3 * Math.sin(m.t * Math.PI), 0.022, 1);
        m.uniforms.uA.value = Math.sin(m.t * Math.PI) * 0.9;
      }
    },
    dispose() {
      group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    },
  };
}
