import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { builders } from './shapes.js';
import { createBackdrop } from './backdrop.js';

// One particle field, fixed behind the page. Each [data-shape] element names the
// form the field takes while that element is on screen; scroll position drives the morph.

// Placement per shape: x and y as a fraction of the half-viewport, scale, brightness.
const WIDE = {
  asteroid: { x: 0.12, y: 0.2, s: 1.42, b: 1 },
  pair: { x: 0.56, y: 0.02, s: 1.05, b: 0.95 },
  network: { x: 0.5, y: 0, s: 0.98, b: 0.9 },
  field: { x: 0, y: 0, s: 1, b: 0.55 },
  contact: { x: 0.62, y: 0.72, s: 1.5, b: 0.6 },
  route: { x: 0.47, y: 0, s: 0.82, b: 0.95 },
  weave: { x: 0.5, y: 0, s: 0.86, b: 0.95 },
  default: { x: 0.48, y: 0, s: 1, b: 0.95 },
};
const TALL = {
  asteroid: { x: 0, y: 0.42, s: 0.8, b: 1 },
  pair: { x: 0.05, y: 0.46, s: 0.6, b: 0.95 },
  network: { x: 0, y: 0.44, s: 0.54, b: 0.9 },
  field: { x: 0, y: 0, s: 1, b: 0.4 },
  contact: { x: 0.1, y: 0.5, s: 0.7, b: 0.9 },
  papers: { x: -0.12, y: 0.47, s: 0.46, b: 0.95 },
  route: { x: 0, y: 0.46, s: 0.44, b: 0.95 },
  weave: { x: 0, y: 0.46, s: 0.48, b: 0.95 },
  orbits: { x: 0, y: 0.46, s: 0.5, b: 0.95 },
  default: { x: 0, y: 0.45, s: 0.56, b: 0.95 },
};

// Rotation over time. Rocks tumble; diagrams only sway so they stay legible.
const SPIN = {
  asteroid: (t) => [0.25, t * 0.09 + 0.6, 0.18],
  pair: (t) => [0.1 + Math.sin(t * 0.2) * 0.08, Math.sin(t * 0.13) * 0.5, 0],
  network: (t) => [0.08, -0.32 + Math.sin(t * 0.25) * 0.16, 0],
  orbits: (t) => [0.42, t * 0.12, 0.1],
  papers: (t) => [-0.08, -0.45 + Math.sin(t * 0.3) * 0.1, 0.04],
  qr: (t) => [0.06, -0.3 + Math.sin(t * 0.3) * 0.14, 0],
  weave: (t) => [-0.55, 0.25 + Math.sin(t * 0.25) * 0.12, 0.35],
  leaf: (t) => [-0.1, Math.sin(t * 0.3) * 0.35, -0.5],
  route: (t) => [-0.95, 0, 0.55 + Math.sin(t * 0.15) * 0.12],
  field: (t) => [0, t * 0.008, 0],
};

// Camera per shape: [orbit, height, distance, roll] on arrival, then as the section scrolls away.
// Angles are radians around the shape; distance 1 is the neutral framing.
const CAMERA = {
  asteroid: [[0, 0, 1, 0], [0.75, 0.42, 0.72, -0.12]],
  pair: [[-0.4, 0.3, 1.02, 0.06], [0.5, -0.22, 0.94, -0.05]],
  network: [[-0.2, 0.2, 1.04, 0], [0.55, -0.14, 0.98, 0.04]],
  orbits: [[-0.35, 0.5, 1.06, 0.1], [0.55, -0.3, 1, -0.08]],
  papers: [[-0.3, 0.22, 1.02, -0.04], [0.55, -0.1, 1, 0.04]],
  qr: [[0.5, 0.26, 1.02, 0.05], [-0.25, -0.18, 1, -0.03]],
  weave: [[-0.3, -0.25, 1.05, -0.06], [0.35, 0.4, 1, 0.06]],
  leaf: [[0.45, -0.32, 1.04, 0.08], [-0.4, 0.34, 0.98, -0.08]],
  route: [[-0.25, 0.3, 1.04, 0.05], [0.3, -0.34, 1, -0.06]],
  field: [[0, 0.12, 1, 0], [0.2, -0.14, 0.92, 0.04]],
  contact: [[-0.35, -0.2, 1.05, 0.08], [0.2, 0.1, 1, 0]],
};

const vertexShader = /* glsl */ `
  attribute vec4 pA, pB;
  attribute vec3 nA, nB;
  attribute vec3 rnd;
  uniform float uMix, uSize, uBright, uLayer, uLayerOn, uPush;
  uniform vec2 uPointer;
  uniform mat3 uRA, uRB;
  varying float vLight;
  varying float vAccent;

  const vec3 SUN = normalize(vec3(-0.75, 0.55, 0.38));

  float lit(vec3 n) {
    if (dot(n, n) < 0.25) return 0.4;
    float day = pow(max(dot(n, SUN), 0.0), 0.85);
    // Sunlight stays put in the world; only faces turned to the camera show.
    return smoothstep(-0.05, 0.2, normalize(normalMatrix * n).z) * (0.03 + 1.05 * day);
  }
  vec2 tagged(float tag) {
    // x: accent amount, y: brightness multiplier
    if (tag < 0.5) return vec2(0.0, 1.0);
    if (tag < 1.5) return vec2(1.0, 1.5);
    float on = 1.0 - step(0.5, abs(tag - 2.0 - uLayer));
    return vec2(on * uLayerOn, mix(1.0, mix(0.3, 1.9, on), uLayerOn));
  }

  void main() {
    // Each particle leaves at its own moment, so the form dissolves rather than tweens.
    float m = clamp(uMix * 1.6 - rnd.x * 0.6, 0.0, 1.0);
    m = m * m * (3.0 - 2.0 * m);
    vec3 p = mix(uRA * pA.xyz, uRB * pB.xyz, m);
    float loose = sin(m * 3.14159);
    p += (rnd - 0.5) * vec3(1.6, 1.1, 1.8) * loose;

    vec2 ta = tagged(pA.w), tb = tagged(pB.w);
    vLight = mix(lit(uRA * nA) * ta.y, lit(uRB * nB) * tb.y, m) * uBright * (0.65 + 0.7 * rnd.y);
    vAccent = mix(ta.x, tb.x, m);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    // The cursor parts the field like a hand through dust.
    vec2 away = mv.xy - uPointer;
    float push = exp(-dot(away, away) * 7.0) * uPush;
    mv.xy += normalize(away + 0.0001) * push * (0.2 + 0.25 * rnd.x);
    vLight *= 1.0 + push * 0.9;
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.7 + 0.6 * rnd.z) / -mv.z;
  }
`;

const fragmentShader = /* glsl */ `
  varying float vLight;
  varying float vAccent;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.15, d) * vLight;
    if (a < 0.004) discard;
    vec3 col = mix(vec3(0.93, 0.95, 1.0), vec3(1.0, 0.36, 0.16), vAccent);
    gl_FragColor = vec4(col * a, a);
  }
`;

export default function Scene({ activeLayer }) {
  const host = useRef(null);
  const layerRef = useRef(-1);
  layerRef.current = activeLayer;

  useEffect(() => {
    const el = host.current;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
    } catch {
      return; // No WebGL: the page is complete without the field.
    }
    renderer.setClearColor(0x000000, 1);
    el.appendChild(renderer.domElement);

    // Start from what the device looks capable of; the frame loop lowers it further if needed.
    const small = innerWidth < 800;
    const modest = (navigator.hardwareConcurrency ?? 8) <= 4 || (navigator.deviceMemory ?? 8) <= 4;
    const count = small ? (modest ? 16000 : 24000) : modest ? 34000 : 56000;
    let quality = 1;
    // One shared shuffle, so drawing fewer points thins every shape evenly.
    const order = Uint32Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const shuffled = (src, size) => {
      const out = new Float32Array(src.length);
      for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) out[i * size + k] = src[order[i] * size + k];
      return out;
    };
    const cache = {};
    const shape = (name) => {
      const key = name === 'contact' ? 'asteroid' : name;
      if (!cache[key]) {
        const { pos, nor } = builders[key](count);
        cache[key] = { pos: new THREE.BufferAttribute(shuffled(pos, 4), 4), nor: new THREE.BufferAttribute(shuffled(nor, 3), 3) };
      }
      return cache[key];
    };
    const spin = (name) => SPIN[name === 'contact' ? 'asteroid' : name];

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 40);
    camera.position.z = 7;
    // The sky has its own fixed camera, so moves around a shape never drag it along.
    const sky = new THREE.Scene();
    const skyCamera = camera.clone();
    renderer.autoClear = false;

    const rnd = new Float32Array(count * 3).map(() => Math.random());
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('rnd', new THREE.BufferAttribute(rnd, 3));

    const uniforms = {
      uMix: { value: 0 }, uSize: { value: 1 }, uBright: { value: still ? 1 : 0 },
      uLayer: { value: -1 }, uLayerOn: { value: 0 },
      uPush: { value: 0 }, uPointer: { value: new THREE.Vector2(99, 99) },
      uRA: { value: new THREE.Matrix3() }, uRB: { value: new THREE.Matrix3() },
    };
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, uniforms,
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      premultipliedAlpha: true,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    scene.add(points);
    const backdrop = createBackdrop({ small });
    sky.add(backdrop.group);

    let stops = [];
    let view = { w: 1, h: 1, halfW: 1, halfH: 1, table: WIDE };
    const measure = () => {
      stops = [...document.querySelectorAll('[data-shape]')].map((node) => ({
        name: node.dataset.shape,
        top: node.getBoundingClientRect().top + scrollY,
      }));
    };
    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const dpr = Math.min(devicePixelRatio, small ? 2 : 1.75) * (0.55 + 0.45 * quality);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      skyCamera.aspect = camera.aspect;
      skyCamera.updateProjectionMatrix();
      const halfH = Math.tan((35 * Math.PI) / 360) * 7;
      view = { w, h, halfW: halfH * (w / h), halfH, table: w <= 800 || w / h <= 0.9 ? TALL : WIDE };
      uniforms.uSize.value = (Math.max(11, h * 0.0165) * dpr) / Math.sqrt(quality);
      backdrop.resize(w, h, dpr);
      measure();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    // Page height changes only move the stops; resizing the canvas for them would flicker.
    const pageObserver = new ResizeObserver(measure);
    pageObserver.observe(document.body);

    // How far through the list of shapes the page is, e.g. 2.4 = 40% from shape 2 to 3.
    const progress = () => {
      const mid = scrollY + view.h / 2;
      let f = 0;
      for (let i = 1; i < stops.length; i++) {
        f += Math.min(1, Math.max(0, (mid - (stops[i].top - view.h * 0.42)) / (view.h * 0.8)));
      }
      return f;
    };

    const euler = new THREE.Euler();
    const m4 = new THREE.Matrix4();
    const setRot = (target, [x, y, z]) => target.setFromMatrix4(m4.makeRotationFromEuler(euler.set(x, y, z)));
    const place = (name) => {
      // Squarer laptop screens: tuck the rock in behind the portrait, clear of the copy.
      if (name === 'asteroid' && view.table === WIDE && view.w / view.h < 1.5) return { x: 0.3, y: 0.24, s: 1.05, b: 1 };
      return view.table[name] ?? view.table.default;
    };
    const lerp = (a, b, t) => a + (b - a) * t;

    // Where the camera is for shape i at this scroll position: 0 on arrival, 1 when it has left.
    const pose = (i, y) => {
      const top = i ? stops[i].top : 0;
      const end = stops[i + 1]?.top ?? top + view.h;
      const t = Math.min(1, Math.max(-0.4, (y - top) / Math.max(view.h, end - top)));
      const [from, to] = CAMERA[stops[i].name];
      return from.map((v, k) => lerp(v, to[k], t));
    };
    const eye = { az: 0, el: 0, d: 1 };
    const aim = (a, b, e, mix) => {
      // Phones frame the shape tightly above the text, so moves are gentler and never closer.
      const tall = view.table === TALL;
      const g = tall ? 0.75 : 1;
      const [az, el, d, roll] = a.map((v, k) => lerp(v, b[k], e));
      const surge = Math.sin(mix * Math.PI);
      eye.az = az * g + Math.sin(clock * 0.17) * 0.035;
      eye.el = el * g + Math.sin(clock * 0.13 + 1) * 0.025;
      // Between shapes the camera flies in through the loose dust, then pulls back.
      eye.d = (tall ? Math.max(1, d) : d) * (1 - surge * (tall ? 0.12 : 0.24));
      const r = 7 * eye.d;
      camera.position.set(Math.sin(eye.az) * Math.cos(eye.el) * r, Math.sin(eye.el) * r, Math.cos(eye.az) * Math.cos(eye.el) * r);
      camera.lookAt(0, 0, 0);
      camera.rotateZ(roll * g + surge * 0.07);
    };

    const pointer = { x: 0, y: 0, on: false };
    const onPointer = (e) => {
      if (e.pointerType !== 'mouse') return;
      pointer.x = e.clientX / innerWidth - 0.5;
      pointer.y = e.clientY / innerHeight - 0.5;
      pointer.on = true;
    };
    addEventListener('pointermove', onPointer, { passive: true });

    let f = progress();
    let sy = scrollY;
    let bound = -1;
    let last = performance.now();
    let clock = 0;
    let raf = 0;

    // Watch real frame times and step quality down (never up) on slower machines.
    let slowFor = 0;
    let settled = 0;
    const adapt = (ms) => {
      settled += ms;
      if (settled < 2500 || ms > 250) return;
      slowFor = ms > 21 ? slowFor + 1 : Math.max(0, slowFor - 1.5);
      if (slowFor < 30 || quality <= 0.35) return;
      quality = Math.max(0.35, quality * 0.75);
      slowFor = 0;
      settled = 1500;
      geometry.setDrawRange(0, Math.floor(count * quality));
      resize();
    };

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (!still) adapt(now - last);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!still) clock += dt;

      const target = progress();
      f = still ? Math.round(target) : lerp(f, target, 1 - Math.exp(-dt * 7));
      if (Math.abs(target - f) < 0.0005) f = target;
      sy = still ? scrollY : lerp(sy, scrollY, 1 - Math.exp(-dt * 6));
      const i = Math.min(stops.length - 2, Math.max(0, Math.floor(f)));
      const mix = f - i;
      const A = stops[i].name;
      const B = stops[i + 1].name;

      if (bound !== i) {
        bound = i;
        const a = shape(A);
        const b = shape(B);
        geometry.setAttribute('pA', a.pos);
        geometry.setAttribute('nA', a.nor);
        geometry.setAttribute('pB', b.pos);
        geometry.setAttribute('nB', b.nor);
      }
      uniforms.uMix.value = mix;
      setRot(uniforms.uRA.value, spin(A)(clock));
      setRot(uniforms.uRB.value, spin(B)(clock));

      const e = mix * mix * (3 - 2 * mix);
      const pa = place(A);
      const pb = place(B);
      if (still) aim(CAMERA[A][0], CAMERA[B][0], e, 0);
      else aim(pose(i, sy), pose(i + 1, sy), e, mix);
      // The camera circles the shape at the origin; a lens shift puts it in its place on screen.
      const sx = lerp(pa.x, pb.x, e);
      const sh = lerp(pa.y, pb.y, e);
      camera.projectionMatrix.elements[8] = -sx;
      camera.projectionMatrix.elements[9] = -sh;
      points.scale.setScalar(lerp(pa.s, pb.s, e));

      const k = 1 - Math.exp(-dt * 3);
      if (!still) {
        points.rotation.y = lerp(points.rotation.y, pointer.x * 0.22, k);
        points.rotation.x = lerp(points.rotation.x, pointer.y * 0.14, k);
        const at = uniforms.uPointer.value;
        const px = (pointer.x * 2 - sx) * view.halfW * eye.d;
        const py = (-pointer.y * 2 - sh) * view.halfH * eye.d;
        if (pointer.on && at.x > 90) at.set(px, py);
        const speed = Math.hypot(px - at.x, py - at.y);
        at.set(lerp(at.x, px, 1 - Math.exp(-dt * 9)), lerp(at.y, py, 1 - Math.exp(-dt * 9)));
        const want = pointer.on ? Math.min(1, 0.35 + speed * 2) : 0;
        uniforms.uPush.value = lerp(uniforms.uPush.value, want, 1 - Math.exp(-dt * 4));
      }
      const intro = still ? 1 : Math.min(1, clock / 1.8);
      uniforms.uBright.value = lerp(pa.b, pb.b, e) * intro * intro * (3 - 2 * intro);
      // On phones the Home text sits over the dust as it re-forms, so keep it faint there.
      if (i === 0 && view.table === TALL) uniforms.uBright.value *= 1 - 0.65 * Math.sin(mix * Math.PI);

      backdrop.update(dt, { clock, page: scrollY / view.h, intro, pointer, eye, halfW: view.halfW, halfH: view.halfH });

      const layer = layerRef.current;
      if (layer >= 0) uniforms.uLayer.value = layer;
      uniforms.uLayerOn.value = lerp(uniforms.uLayerOn.value, layer >= 0 ? 1 : 0, 1 - Math.exp(-dt * 10));

      renderer.clear();
      renderer.render(sky, skyCamera);
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(frame);

    // Build the remaining shapes in idle time so the first morph never stutters.
    const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 60));
    let alive = true;
    const names = Object.keys(builders);
    const warm = () => {
      if (!alive || !names.length) return;
      shape(names.shift());
      idle(warm);
    };
    idle(warm);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      pageObserver.disconnect();
      backdrop.dispose();
      removeEventListener('pointermove', onPointer);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={host} className="scene" aria-hidden="true" />;
}
