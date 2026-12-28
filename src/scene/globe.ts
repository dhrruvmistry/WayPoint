import * as THREE from "three";
import type { KnownCity } from "@/lib/city";
import { sunPoint, type Point } from "@/lib/geo";
import type { Livery } from "@/lib/liveries";
import { makePlane, makeShadow } from "./plane";

export const R = 100;
const RAD = Math.PI / 180;
const LAND = R + 0.35;

export const toVec = ({ lat, lon }: Point, r = 1) => {
  const c = Math.cos(lat * RAD) * r;
  return new THREE.Vector3(c * Math.cos(lon * RAD), Math.sin(lat * RAD) * r, -c * Math.sin(lon * RAD));
};
export const toPoint = (v: THREE.Vector3): Point => ({
  lat: Math.asin(THREE.MathUtils.clamp(v.y / v.length(), -1, 1)) / RAD,
  lon: Math.atan2(-v.z, v.x) / RAD,
});

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Moves a value toward a target at the same speed whatever the frame rate. */
const ease = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);

/* Day and night meet in a clean cut, the way a poster would print it. */
const NIGHT = /* glsl */ `
  uniform vec3 uSun; uniform vec3 uNight;
  vec3 shade(vec3 c, vec3 n) {
    float d = dot(n, uSun);
    float dusk = smoothstep(.055, .049, d), dark = smoothstep(-.079, -.085, d);
    return mix(c, uNight, dusk * .3 + dark * .38);
  }`;

const surface = (fragment: string, extra: Record<string, THREE.IUniform>, shared: Record<string, THREE.IUniform>, attribute = "") =>
  new THREE.ShaderMaterial({
    uniforms: { ...shared, ...extra },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying float vTone; ${attribute}
      void main() { vN = normalize(position); vTone = ${attribute ? "tone" : "0."}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vN; varying float vTone; ${NIGHT} ${fragment}`,
    side: THREE.DoubleSide,
  });

/* The four-stripe ribbon every flight leaves behind. */
class Ribbon {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor(readonly path: Path, colors: THREE.IUniform, width: THREE.IUniform) {
    const n = 420;
    const pos: number[] = [], side: number[] = [], uv: number[] = [], index: number[] = [];
    for (let i = 0; i <= n; i++) {
      const { at: on, up, right } = path.sample(i / n);
      const at = on.addScaledVector(up, -0.07);
      for (const s of [-1, 1]) { pos.push(at.x, at.y, at.z); side.push(right.x * s, right.y * s, right.z * s); uv.push(i / n, (s + 1) / 2); }
      if (i < n) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("side", new THREE.Float32BufferAttribute(side, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uColors: colors, uWidth: width, uHead: { value: 0 }, uTail: { value: 0 } },
      vertexShader: `attribute vec3 side; uniform float uWidth; varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + side * uWidth, 1.); }`,
      fragmentShader: `uniform vec3 uColors[4]; uniform float uHead, uTail; varying vec2 vUv;
        void main() { if (vUv.x > uHead || vUv.x < uTail) discard;
          int i = int(min(3., floor(vUv.y * 4.)));
          vec3 c = i == 0 ? uColors[0] : i == 1 ? uColors[1] : i == 2 ? uColors[2] : uColors[3];
          gl_FragColor = vec4(c, 1.); }`,
      side: THREE.DoubleSide,
    }));
    this.mesh.frustumCulled = false;
  }
  set(head: number, tail = 0) { this.mesh.material.uniforms.uHead.value = head; this.mesh.material.uniforms.uTail.value = tail; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** A great-circle flight from one point to another, with a climb and a descent. */
class Path {
  readonly angle: number;
  private a: THREE.Vector3;
  private b: THREE.Vector3;
  readonly peak: number;
  constructor(from: Point, to: Point) {
    this.a = toVec(from);
    this.b = toVec(to);
    this.angle = Math.max(0.0005, this.a.angleTo(this.b));
    // Straight through the Earth has no single shortest way round, so nudge it.
    if (this.angle > Math.PI - 0.01) this.b.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.03);
    this.peak = THREE.MathUtils.clamp(this.angle * 10, 1.6, 11);
  }
  ground(t: number) {
    const s = Math.sin(this.angle);
    return this.a.clone().multiplyScalar(Math.sin((1 - t) * this.angle) / s).addScaledVector(this.b, Math.sin(t * this.angle) / s).normalize();
  }
  height(t: number) { return 0.75 + this.peak * smooth(0, 0.3, t) * smooth(1, 0.68, t); }
  sample(t: number) {
    const up = this.ground(t);
    const at = up.clone().multiplyScalar(R + this.height(t));
    const e = 0.002;
    const p = this.ground(Math.max(0, t - e)).multiplyScalar(R + this.height(Math.max(0, t - e)));
    const q = this.ground(Math.min(1, t + e)).multiplyScalar(R + this.height(Math.min(1, t + e)));
    const forward = q.sub(p).normalize();
    const right = up.clone().cross(forward).normalize();
    return { at, up, forward, right };
  }
}

export type Telemetry = { mode: Mode; at: Point; progress: number; leg: number; altitude: number; speed: number; near: KnownCity | null };
type Mode = "idle" | "flight" | "pilot";
type Events = { onTelemetry?: (t: Telemetry) => void; onPick?: (p: Point) => void; onArrive?: () => void };

export async function loadLand(): Promise<ArrayBuffer> {
  const r = await fetch("/world/land.bin");
  if (!r.ok) throw new Error("The globe couldn't load.");
  return r.arrayBuffer();
}

export class GlobeScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.5, 900);
  private plane: ReturnType<typeof makePlane>;
  private shadow = makeShadow();
  private shared: Record<string, THREE.IUniform> = { uSun: { value: new THREE.Vector3(1, 0, 0) }, uNight: { value: new THREE.Color() } };
  private sea = { value: new THREE.Color() };
  private lands = { value: [0, 1, 2, 3, 4].map(() => new THREE.Color()) };
  private dots = { value: new THREE.Color() };
  private close = { value: 0 }; // day-time city marks only show up close
  private stripes = { value: [0, 1, 2, 3].map(() => new THREE.Color()) };
  private ribbonWidth = { value: 1.6 };
  private clouds!: THREE.InstancedMesh;
  private pins = new THREE.Group();
  private sun = new THREE.DirectionalLight("#fff", 2.4);
  private frame = 0;
  private last = 0;
  private time = 0;
  private resizer: ResizeObserver;
  private labels: HTMLElement[] = [];
  private stop = new AbortController();

  private mode: Mode = "idle";
  // The globe view: where the camera hangs, and where it's heading
  private look = { lat: 24, lon: 10 };
  private aim: Point | null = null;
  private spin = 0;
  private distance = 330;
  private wantDistance = 330;
  private shift = { x: 0, y: 0 };
  private wantShift = { x: 0, y: 0 };
  // The plane wandering round the globe on the first screen
  private wander: { path: Path; ribbon: Ribbon; t: number; next: number }[] = [];
  private route: { paths: Path[]; ribbons: Ribbon[] } | null = null;
  private reveal = 0;
  // A flight in progress
  private leg = 0;
  private t = 0;
  private flightTime = 0;
  private ready = false;
  private arrived = false;
  private blend = 0; // 0 is the globe view, 1 is behind the plane
  private near: KnownCity | null = null;
  private sinceReport = 0;
  // Free flight
  private pilot = { at: new THREE.Vector3(1, 0, 0), forward: new THREE.Vector3(0, 1, 0), bank: 0, speed: 0.1 };
  keys = { left: false, right: false, fast: false };
  steer = 0;
  private rig = { position: new THREE.Vector3(0, 0, 330), target: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };

  constructor(
    private canvas: HTMLCanvasElement,
    private labelHost: HTMLElement,
    land: ArrayBuffer,
    private cities: KnownCity[],
    livery: Livery,
    private events: Events,
    private calm: boolean,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.plane = makePlane(livery);
    this.build(land);
    this.setLivery(livery);
    this.nextWander();
    this.listen();
    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(canvas);
    this.resize();
    const s = sunPoint(new Date());
    this.shared.uSun.value.copy(toVec(s));
    this.frame = requestAnimationFrame(this.loop);
  }

  /* Building the world */

  private build(buffer: ArrayBuffer) {
    const [nv, ni, nc] = new Uint32Array(buffer, 0, 3);
    let o = 12;
    const index = new Uint32Array(buffer, o, ni); o += ni * 4;
    const ll = new Int16Array(buffer, o, nv * 2); o += nv * 4;
    const coast = new Int16Array(buffer, o, nc * 2); o += nc * 4;
    const tone = new Uint8Array(buffer, o, nv);

    const place = (out: Float32Array, i: number, lon: number, lat: number, r: number) => {
      const c = Math.cos(lat * RAD) * r;
      out[i] = c * Math.cos(lon * RAD); out[i + 1] = Math.sin(lat * RAD) * r; out[i + 2] = -c * Math.sin(lon * RAD);
    };
    const pos = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) place(pos, i * 3, ll[i * 2] / 180, ll[i * 2 + 1] / 180, LAND);
    const landG = new THREE.BufferGeometry();
    landG.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    landG.setAttribute("tone", new THREE.BufferAttribute(Float32Array.from(tone), 1));
    landG.setIndex(new THREE.BufferAttribute(index, 1));
    const landM = surface(
      `uniform vec3 uLand[5]; void main() { int i = int(vTone + .5);
        vec3 c = i == 0 ? uLand[0] : i == 1 ? uLand[1] : i == 2 ? uLand[2] : i == 3 ? uLand[3] : uLand[4];
        gl_FragColor = vec4(shade(c, normalize(vN)), 1.); }`,
      { uLand: this.lands }, this.shared, "attribute float tone;",
    );
    this.scene.add(new THREE.Mesh(landG, landM));

    // The cut edge of the land, standing up from the sea
    const wall = new Float32Array((nc / 2) * 18);
    for (let i = 0, k = 0; i < nc; i += 2, k += 18) {
      const [aLon, aLat, bLon, bLat] = [coast[i * 2] / 180, coast[i * 2 + 1] / 180, coast[i * 2 + 2] / 180, coast[i * 2 + 3] / 180];
      place(wall, k, aLon, aLat, LAND); place(wall, k + 3, bLon, bLat, LAND); place(wall, k + 6, aLon, aLat, R - 0.1);
      place(wall, k + 9, bLon, bLat, LAND); place(wall, k + 12, bLon, bLat, R - 0.1); place(wall, k + 15, aLon, aLat, R - 0.1);
    }
    const wallG = new THREE.BufferGeometry();
    wallG.setAttribute("position", new THREE.BufferAttribute(wall, 3));
    this.scene.add(new THREE.Mesh(wallG, surface(`void main() { gl_FragColor = vec4(shade(uNight, normalize(vN)), 1.); }`, {}, this.shared)));

    this.scene.add(new THREE.Mesh(
      new THREE.SphereGeometry(R, 160, 100),
      surface(
        `uniform vec3 uSea; void main() { vec3 n = normalize(vN);
          vec2 g = vec2(atan(-n.z, n.x), asin(n.y)) * 57.29578 / 15.;
          vec2 w = fwidth(g); vec2 l = abs(fract(g - .5) - .5) / max(w, .0001);
          float line = (1. - min(min(l.x, l.y) * .8, 1.)) * step(w.x, .5) * step(abs(n.y), .97);
          gl_FragColor = vec4(shade(mix(uSea, uNight, line * .22), n), 1.); }`,
        { uSea: this.sea }, this.shared,
      ),
    ));

    // Cities: small marks by day, lights by night
    const cp: number[] = [], cs: number[] = [];
    for (const c of this.cities) { const v = toVec(c, LAND + 0.05); cp.push(v.x, v.y, v.z); cs.push(Math.min(3.2, 0.9 + Math.log10(1 + c.people) * 0.55)); }
    const cityG = new THREE.BufferGeometry();
    cityG.setAttribute("position", new THREE.Float32BufferAttribute(cp, 3));
    cityG.setAttribute("size", new THREE.Float32BufferAttribute(cs, 1));
    this.scene.add(new THREE.Points(cityG, new THREE.ShaderMaterial({
      uniforms: { ...this.shared, uDot: this.dots, uClose: this.close, uPx: { value: this.renderer.getPixelRatio() } },
      vertexShader: `attribute float size; uniform float uPx; varying vec3 vN;
        void main() { vN = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = size * uPx * clamp(230. / -p.z, .8, 3.); }`,
      fragmentShader: `uniform vec3 uSun, uNight, uDot; uniform float uClose; varying vec3 vN;
        void main() { if (length(gl_PointCoord - .5) > .5) discard; float dark = step(dot(vN, uSun), -.08);
          gl_FragColor = vec4(mix(uNight, uDot, dark), mix(.55 * uClose, 1., dark)); }`,
      transparent: true, depthWrite: false,
    })));

    // Paper-white clouds, more useful for a feeling of speed than for weather
    const puffs: THREE.Matrix4[] = [];
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 170; i++) {
      const up = toVec({ lat: Math.asin(rnd() * 1.8 - 0.9) / RAD, lon: rnd() * 360 - 180 });
      const right = new THREE.Vector3(0, 1, 0).cross(up).normalize();
      const fwd = up.clone().cross(right);
      const size = 0.55 + rnd() * 0.9, h = R + 3.2 + rnd() * 3.5;
      for (let k = 0; k < 4; k++) {
        const s = size * (k === 1 ? 1.25 : 0.65 + rnd() * 0.4);
        const at = up.clone().multiplyScalar(h).addScaledVector(right, (k - 1.4) * size * 1.15).addScaledVector(fwd, (rnd() - 0.5) * size);
        puffs.push(new THREE.Matrix4().makeBasis(right.clone().multiplyScalar(s), up.clone().multiplyScalar(s * 0.45), fwd.clone().multiplyScalar(s * 0.8)).setPosition(at));
      }
    }
    this.clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshLambertMaterial({ color: "#fff", emissive: "#8c8c9c", emissiveIntensity: 0.55, transparent: true }), puffs.length);
    puffs.forEach((m, i) => this.clouds.setMatrixAt(i, m));
    this.clouds.frustumCulled = false;
    this.scene.add(this.clouds, this.pins, this.plane.root, this.shadow);
    this.scene.add(new THREE.HemisphereLight("#fff", "#b9b2c9", 1.9), this.sun);

    for (let i = 0; i < 9; i++) {
      const el = document.createElement("span");
      el.className = "city-label";
      this.labelHost.append(el);
      this.labels.push(el);
    }
  }

  setLivery(l: Livery) {
    const color = (c: THREE.Color, hex: string) => c.setStyle(hex, THREE.LinearSRGBColorSpace); // shaders here write colours straight to the screen
    color(this.sea.value, l.sea);
    color(this.shared.uNight.value, l.night);
    color(this.dots.value, l.stripes[0]);
    l.land.forEach((c, i) => color(this.lands.value[i], c));
    l.stripes.forEach((c, i) => color(this.stripes.value[i], c));
    this.plane.paint(l);
    this.pins.children.forEach((p) => ((p as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(l.ink));
    this.ink = l.ink;
  }
  private ink = "#000";

  /* What the page asks for */

  /** Where the globe sits on the screen, as a share of its size, and how big it is. */
  frameAt(x: number, y: number, distance: number) {
    this.wantShift = { x, y };
    this.wantDistance = distance;
  }

  showRoute(stops: Point[]) {
    this.clearRoute();
    this.pins.clear();
    for (const s of stops) {
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.95, 18, 14), new THREE.MeshBasicMaterial({ color: this.ink }));
      pin.position.copy(toVec(s, LAND + 0.3));
      this.pins.add(pin);
    }
    if (stops.length === 0) { this.aim = null; return; }
    if (stops.length === 1) { this.aim = { ...stops[0] }; return; }
    const paths = stops.slice(1).map((s, i) => new Path(stops[i], s));
    const ribbons = paths.map((p) => new Ribbon(p, this.stripes, this.ribbonWidth));
    ribbons.forEach((r) => this.scene.add(r.mesh));
    this.route = { paths, ribbons };
    this.reveal = 0;
    const mid = toPoint(paths[0].ground(stops.length === 2 ? 0.62 : 1));
    this.aim = { lat: THREE.MathUtils.clamp(mid.lat - 6, -55, 60), lon: mid.lon };
  }

  private clearRoute() {
    this.route?.ribbons.forEach((r) => r.dispose());
    this.route = null;
  }

  takeOff() {
    if (!this.route) return;
    this.mode = "flight";
    this.leg = 0; this.t = 0; this.flightTime = 0; this.ready = false; this.arrived = false;
    this.route.ribbons.forEach((r) => r.set(0));
  }
  /** The plan is written, so the plane may land. */
  land() { this.ready = true; }
  skip() { this.ready = true; this.flightTime = 1000; }

  flyFree(from: Point) {
    this.clearRoute();
    this.pins.clear();
    const up = toVec(from);
    this.pilot.at.copy(up);
    this.pilot.forward.set(0, 1, 0).cross(up).normalize();
    this.pilot.bank = 0;
    this.steer = 0;
    this.keys = { left: false, right: false, fast: false };
    this.mode = "pilot";
  }

  home() {
    if (this.mode === "pilot") this.look = toPoint(this.pilot.at);
    this.mode = "idle";
    this.aim = null;
    this.wander.forEach((w) => w.ribbon.dispose());
    this.wander = [];
    this.nextWander();
  }

  /* Pointer: drag turns the globe, a tap picks a city */

  private listen() {
    const { signal } = this.stop;
    let from: { x: number; y: number; moved: boolean } | null = null;
    this.canvas.addEventListener("pointerdown", (e) => {
      from = { x: e.clientX, y: e.clientY, moved: false };
      this.canvas.setPointerCapture(e.pointerId);
    }, { signal });
    this.canvas.addEventListener("pointermove", (e) => {
      if (!from) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (!from.moved && Math.hypot(dx, dy) < 6) return;
      from = { x: e.clientX, y: e.clientY, moved: true };
      if (this.mode === "pilot") { this.steer = THREE.MathUtils.clamp(this.steer + dx / 90, -1, 1); return; }
      this.aim = null;
      this.look.lon -= dx * 0.22;
      this.look.lat = THREE.MathUtils.clamp(this.look.lat + dy * 0.18, -70, 75);
      this.spin = -dx * 5;
    }, { signal });
    const up = (e: PointerEvent) => {
      if (from && !from.moved && e.type === "pointerup" && this.mode === "idle") {
        const box = this.canvas.getBoundingClientRect();
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), this.camera);
        const hit = ray.ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), LAND), new THREE.Vector3());
        if (hit) this.events.onPick?.(toPoint(hit));
      }
      from = null;
      this.steer = 0;
    };
    this.canvas.addEventListener("pointerup", up, { signal });
    this.canvas.addEventListener("pointercancel", up, { signal });
    document.addEventListener("visibilitychange", () => {
      cancelAnimationFrame(this.frame);
      this.last = 0;
      if (!document.hidden) this.frame = requestAnimationFrame(this.loop);
    }, { signal });
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private nextWander() {
    const big = this.cities.slice(0, 90);
    // The first flight starts where the globe is facing, so there's a plane to see straight away.
    const front = big.filter((c) => Math.abs(c.lon - this.look.lon) < 45 && Math.abs(c.lat - 20) < 35);
    const from = this.wander.at(-1) ? this.wanderTo : front[Math.floor(Math.random() * front.length)] ?? big[0];
    let to = from;
    for (let i = 0; i < 40; i++) {
      to = big[Math.floor(Math.random() * big.length)];
      const a = toVec(from).angleTo(toVec(to));
      if (a > 0.7 && a < 1.9 && (this.wander.length || front.includes(to))) break;
    }
    this.wanderTo = to;
    const path = new Path(from, to);
    const ribbon = new Ribbon(path, this.stripes, this.ribbonWidth);
    this.scene.add(ribbon.mesh);
    this.wander.push({ path, ribbon, t: this.wander.length || this.time > 1 ? 0 : 0.3, next: 0 });
  }
  private wanderTo!: KnownCity;

  /* Every frame */

  private place(at: THREE.Vector3, up: THREE.Vector3, forward: THREE.Vector3, bank: number, size: number) {
    const right = up.clone().cross(forward).normalize();
    const top = forward.clone().cross(right).normalize();
    const { root } = this.plane;
    root.position.copy(at);
    root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, top, forward));
    root.rotateZ(bank);
    root.scale.setScalar(size);
    this.shadow.position.copy(at).normalize().multiplyScalar(LAND + 0.08);
    this.shadow.quaternion.copy(root.quaternion);
    this.shadow.scale.setScalar(size);
  }

  private loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0.016);
    this.last = now;
    this.time += dt;
    this.plane.tick(this.time);

    const flying = this.mode !== "idle";
    this.blend = ease(this.blend, flying ? 1 : 0, flying ? 1.5 : 2.4, dt);
    this.ribbonWidth.value = ease(this.ribbonWidth.value, flying ? 0.27 : 1.5, 2.2, dt);
    this.close.value = this.blend;
    this.pins.children.forEach((p) => p.scale.setScalar(1 - this.blend * 0.84));
    this.shadow.visible = this.blend > 0.2;
    (this.clouds.material as THREE.MeshLambertMaterial).opacity = this.blend;
    this.clouds.visible = this.blend > 0.03;

    let chase: { at: THREE.Vector3; up: THREE.Vector3; forward: THREE.Vector3; right: THREE.Vector3 } | null = null;
    let progress = 0, altitude = 0, speed = 0;

    if (this.mode === "flight" && this.route) {
      this.flightTime += dt;
      const { paths, ribbons } = this.route;
      const legTime = Math.max(6.5, 15 / paths.length);
      // Until the plan is written the plane eases toward, but never reaches, the last stretch.
      const holding = !this.ready && this.leg === paths.length - 1 && this.t > 0.66;
      const rate = this.flightTime > 900 ? 1.4 : holding ? Math.max(0.0015, (0.8 - this.t) * 0.09) : 1 / legTime;
      this.t = Math.min(1, this.t + rate * dt * (0.45 + 0.75 * smooth(0, 0.12, this.t)));
      ribbons.forEach((r, i) => r.set(i < this.leg ? 1 : i === this.leg ? this.t : 0));
      const path = paths[this.leg];
      chase = path.sample(this.t);
      progress = this.t;
      altitude = path.height(this.t) - 0.75;
      altitude = (altitude / path.peak) * 11.9;
      speed = altitude < 0.05 && this.t > 0.98 ? 0 : 260 + 640 * smooth(0, 9, altitude);
      this.place(chase.at, chase.up, chase.forward, Math.sin(this.time * 0.6) * 0.07, 0.3);
      if (this.t >= 1) {
        if (this.leg < paths.length - 1) { this.leg++; this.t = 0; }
        else if (!this.arrived) { this.arrived = true; this.events.onArrive?.(); }
      }
    } else if (this.mode === "pilot") {
      const p = this.pilot;
      const turn = THREE.MathUtils.clamp((this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0) + this.steer, -1, 1);
      p.speed = ease(p.speed, this.keys.fast ? 0.2 : 0.075, 1.6, dt);
      p.bank = ease(p.bank, turn * 0.75, 3.2, dt);
      const up = p.at.clone();
      p.forward.applyAxisAngle(up, -p.bank * 1.25 * dt);
      const axis = up.clone().cross(p.forward).normalize();
      p.at.applyAxisAngle(axis, p.speed * dt).normalize();
      p.forward.applyAxisAngle(axis, p.speed * dt);
      p.forward.addScaledVector(p.at, -p.forward.dot(p.at)).normalize();
      chase = { at: p.at.clone().multiplyScalar(R + 5.2), up: p.at.clone(), forward: p.forward.clone(), right: axis };
      altitude = 11.3; speed = this.keys.fast ? 1450 : 880;
      this.place(chase.at, chase.up, chase.forward, p.bank, 0.3);
    } else if (this.route) {
      // The chosen route draws itself, then the plane waits at the start
      this.reveal = this.calm ? 1 : Math.min(1, this.reveal + dt / 1.5);
      const e = 1 - (1 - this.reveal) ** 3;
      const n = this.route.paths.length;
      this.route.ribbons.forEach((r, i) => r.set(clamp01(e * n - i)));
      const i = Math.min(n - 1, Math.floor(e * n));
      const s = this.route.paths[i].sample(Math.min(0.985, clamp01(e * n - i)));
      this.place(s.at, s.up, s.forward, 0, 1.5);
    } else {
      const w = this.wander.at(-1)!;
      w.t += (this.calm ? 0 : dt) / (w.path.angle * 9);
      if (this.calm) w.t = 0.6;
      const s = w.path.sample(Math.min(1, w.t));
      this.place(s.at, s.up, s.forward, Math.sin(this.time * 0.7) * 0.12, 1.75);
      w.ribbon.set(w.t);
      for (const old of this.wander.slice(0, -1)) { old.next += dt / 5; old.ribbon.set(1, old.next); }
      if (this.wander[0].next >= 1) this.wander.shift()!.ribbon.dispose();
      if (w.t >= 1) this.nextWander();
    }
    const planning = Boolean(this.route) || flying;
    this.wander.forEach((w) => (w.ribbon.mesh.visible = !planning));

    this.moveCamera(dt, chase);
    this.sun.position.copy(this.camera.position).addScaledVector(this.rig.up, 60);
    this.renderer.render(this.scene, this.camera);
    if (this.near !== null || this.blend > 0.5 || this.labels[0].style.opacity === "1") this.placeLabels(chase?.at ?? null);

    this.sinceReport += dt;
    if (flying && chase && this.sinceReport > 0.16) {
      this.sinceReport = 0;
      const at = toPoint(chase.at);
      this.near = this.closest(chase.at);
      this.events.onTelemetry?.({ mode: this.mode, at, progress, leg: this.leg, altitude, speed, near: this.near });
    }
  };

  private closest(at: THREE.Vector3) {
    const p = toPoint(at);
    const c = Math.cos(p.lat * RAD);
    let best: KnownCity | null = null, score = Infinity;
    for (const city of this.cities) {
      let dLon = Math.abs(city.lon - p.lon);
      if (dLon > 180) dLon = 360 - dLon;
      const s = Math.hypot(city.lat - p.lat, dLon * c) - Math.log10(1 + city.people) * 0.35;
      if (s < score) { score = s; best = city; }
    }
    return best;
  }

  private moveCamera(dt: number, chase: { at: THREE.Vector3; up: THREE.Vector3; forward: THREE.Vector3; right: THREE.Vector3 } | null) {
    // The globe view
    if (this.aim) {
      let d = this.aim.lon - this.look.lon;
      d = ((((d + 180) % 360) + 360) % 360) - 180;
      this.look.lon += d * (1 - Math.exp(-2.6 * dt));
      this.look.lat = ease(this.look.lat, this.aim.lat, 2.6, dt);
    } else if (this.mode === "idle") {
      this.spin = ease(this.spin, this.calm ? 0 : 3.2, 1.6, dt);
      this.look.lon += this.spin * dt;
    }
    this.distance = ease(this.distance, this.wantDistance, 2.4, dt);
    this.shift.x = ease(this.shift.x, this.wantShift.x, 2.4, dt);
    this.shift.y = ease(this.shift.y, this.wantShift.y, 2.4, dt);
    const far = toVec(this.look, this.distance);

    if (chase) {
      const orbit = this.mode === "flight";
      // Swing out to the side in the middle of the flight for a look at the plane
      const side = orbit ? smooth(0.26, 0.4, this.t) * smooth(0.72, 0.56, this.t) : 0;
      const tall = Math.max(1, 1.15 / this.camera.aspect); // a narrow screen needs more room around the plane
      const back = 4.9 - side * 3, lift = 2.5 - side * 1.5;
      const position = chase.at.clone().addScaledVector(chase.forward, -back).addScaledVector(chase.up, lift).addScaledVector(chase.right, side * 4.2 * Math.min(2.1, tall));
      const min = R + 1.1;
      if (position.length() < min) position.setLength(min);
      const target = chase.at.clone().addScaledVector(chase.forward, 2 - side * 1.9).addScaledVector(chase.up, -0.35 + side * 0.25);
      const k = this.blend > 0.97 ? 1 - Math.exp(-7 * dt) : 1;
      this.rig.position.lerp(position, k);
      this.rig.target.lerp(target, k);
      this.rig.up.lerp(chase.up, k).normalize();
    }
    const b = chase ? smooth(0, 0.97, this.blend) : smooth(0, 1, this.blend);
    // Blend by direction and height, so the camera never cuts through the globe.
    const from = far.clone().normalize(), to = this.rig.position.clone().normalize();
    const dir = from.lerp(to, b).normalize();
    const height = THREE.MathUtils.lerp(Math.log(this.distance - R), Math.log(Math.max(1.1, this.rig.position.length() - R)), b);
    if (b > 0.999) this.camera.position.copy(this.rig.position);
    else this.camera.position.copy(dir).multiplyScalar(R + Math.exp(height));
    this.camera.up.set(0, 1, 0).lerp(this.rig.up, b).normalize();
    this.camera.lookAt(new THREE.Vector3().lerp(this.rig.target, smooth(0, 0.7, b)));
    this.camera.fov = 40 + b * 16;
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const free = 1 - b;
    this.camera.setViewOffset(w, h, -this.shift.x * w * free, -this.shift.y * h * free + h * 0.07 * b, w, h);
    this.camera.updateProjectionMatrix();
  }

  /** Names the biggest cities in view while flying. */
  private placeLabels(at: THREE.Vector3 | null) {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const taken: { x: number; y: number }[] = [];
    let n = 0;
    if (at && this.blend > 0.85) {
      const here = at.clone().normalize();
      const v = new THREE.Vector3();
      for (const c of this.cities) {
        if (n >= this.labels.length) break;
        if (c.people < 500 && c.people !== 60) continue;
        toVecInto(c, v);
        const cos = v.dot(here);
        if (cos < 0.94) continue;
        v.multiplyScalar(LAND).project(this.camera);
        const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h;
        if (v.z > 1 || x < 30 || x > w - 90 || y < 90 || y > h - 190) continue;
        if (taken.some((t) => Math.abs(t.x - x) < 130 && Math.abs(t.y - y) < 34)) continue;
        taken.push({ x, y });
        const el = this.labels[n++];
        if (el.textContent !== c.name) el.textContent = c.name;
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        el.style.opacity = "1";
      }
    }
    for (; n < this.labels.length; n++) this.labels[n].style.opacity = "0";
  }

  /** A still picture of the scene, for tests and pictures. */
  get state() { return { mode: this.mode, t: this.t, leg: this.leg, blend: this.blend }; }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.stop.abort();
    this.resizer.disconnect();
    this.labels.forEach((l) => l.remove());
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const x of [m.material].flat()) x?.dispose?.();
    });
    this.renderer.dispose();
  }
}

function toVecInto({ lat, lon }: Point, v: THREE.Vector3) {
  const c = Math.cos(lat * RAD);
  return v.set(c * Math.cos(lon * RAD), Math.sin(lat * RAD), -c * Math.sin(lon * RAD));
}
