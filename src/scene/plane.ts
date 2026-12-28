import * as THREE from "three";
import type { Livery } from "@/lib/liveries";

/** A four-engine 1960s jet, built from code so that any livery can repaint it. Nose points to +Z, up is +Y. */
const LENGTH = 10;

const steps = new THREE.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, THREE.RedFormat);
steps.minFilter = steps.magFilter = THREE.NearestFilter;
steps.needsUpdate = true;
const toon = (color: string) => new THREE.MeshToonMaterial({ color, gradientMap: steps, side: THREE.DoubleSide });

type XY = [number, number];
/** A flat part drawn on the ground plane (x across, z along) and given a thickness. */
function slab(points: XY[], thick: number, material: THREE.Material) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
  g.translate(0, 0, -thick / 2);
  g.rotateX(Math.PI / 2);
  return new THREE.Mesh(g, material);
}
const mix = (a: XY, b: XY, t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function paintBody(ctx: CanvasRenderingContext2D, l: Livery) {
  const { width: w, height: h } = ctx.canvas; // x runs around the body from the belly, y from nose to tail
  ctx.fillStyle = l.body;
  ctx.fillRect(0, 0, w, h);
  const both = (from: number, to: number, y: number, hh: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(from * w, y * h, (to - from) * w, hh * h);
    ctx.fillRect((1 - to) * w, y * h, (to - from) * w, hh * h);
  };
  both(0, 0.17, 0, 1, l.belly);
  l.stripes.forEach((s, i) => both(0.17 + i * 0.017, 0.187 + i * 0.017, 0, 1, s));
  for (let y = 0.17; y < 0.8; y += 0.0165) both(0.262, 0.279, y, 0.008, l.night);
  both(0.31, 0.485, 0.052, 0.024, l.night); // cockpit glass
}

export function makePlane(livery: Livery) {
  const root = new THREE.Group();
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 2048;
  const skin = new THREE.CanvasTexture(canvas);
  skin.colorSpace = THREE.SRGBColorSpace;
  skin.anisotropy = 8;

  const mats = {
    skin: new THREE.MeshToonMaterial({ map: skin, gradientMap: steps }),
    wing: toon("#fff"), metal: toon("#dfe3ea"), dark: toon("#1a1524"),
    s: [0, 1, 2, 3].map(() => toon("#fff")),
  };

  // Body: radius along the length, nose first
  const profile: XY[] = [[0, 5], [0.17, 4.93], [0.33, 4.75], [0.47, 4.4], [0.55, 3.9], [0.58, 3.2], [0.58, -1.6], [0.53, -2.7], [0.4, -3.7], [0.24, -4.5], [0.1, -4.95], [0, -5]];
  const curve = new THREE.CatmullRomCurve3(profile.map(([r, z]) => new THREE.Vector3(r, z, 0)), false, "centripetal");
  const points = curve.getPoints(70).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)).reverse();
  const body = new THREE.LatheGeometry(points, 40);
  body.rotateX(Math.PI / 2);
  const pos = body.attributes.position, uv = body.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setY(i, (pos.getZ(i) + LENGTH / 2) / LENGTH);
  root.add(new THREE.Mesh(body, mats.skin));

  const fans: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const S = (p: XY): XY => [p[0] * side, p[1]];
    const wing = new THREE.Group();
    const rootFront: XY = [0.35, 1.5], tipFront: XY = [5, -1.75], tipBack: XY = [5, -2.35], rootBack: XY = [0.35, -1.1];
    const kink: XY = [1.9, -1.15];
    wing.add(slab([rootFront, tipFront, tipBack, kink, rootBack].map(S), 0.11, mats.wing));
    // Ribbon colours across the wing tip
    mats.s.forEach((m, i) => {
      const a = 0.8 + i * 0.05, b = a + 0.05;
      wing.add(slab([mix(rootFront, tipFront, a), mix(rootFront, tipFront, b), mix(kink, tipBack, (b - 0.33) / 0.67), mix(kink, tipBack, (a - 0.33) / 0.67)].map(S), 0.13, m));
    });
    for (const [x, z] of [[1.75, 0.55], [3.3, -0.55]] as XY[]) {
      const pod = new THREE.Group();
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.19, 1.25, 20, 1, true), mats.wing);
      shell.rotation.x = Math.PI / 2;
      const lip = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 8, 22), mats.s[1]);
      lip.position.z = 0.62;
      const inside = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20), mats.dark);
      inside.position.z = 0.42;
      const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.5, 14), mats.dark);
      nozzle.rotation.x = -Math.PI / 2;
      nozzle.position.z = -0.8;
      const fan = new THREE.Group();
      for (let k = 0; k < 7; k++) {
        const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.24), mats.metal);
        blade.position.y = 0.13;
        const arm = new THREE.Group();
        arm.rotation.z = (k / 7) * Math.PI * 2;
        arm.add(blade);
        fan.add(arm);
      }
      fan.position.z = 0.47;
      fans.push(fan);
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.7), mats.wing);
      pylon.position.set(0, 0.32, -0.15);
      pod.add(shell, lip, inside, nozzle, fan, pylon);
      pod.position.set(x * side, -0.42, z);
      wing.add(pod);
    }
    wing.position.y = -0.24;
    wing.rotation.z = 0.085 * side;
    root.add(wing);

    const tail = slab([[0.1, -3.55], [1.85, -4.7], [1.85, -5.05], [0.1, -4.6]].map(S as (p: number[]) => XY), 0.07, mats.wing);
    tail.position.y = 0.18;
    tail.rotation.z = 0.1 * side;
    root.add(tail);
  }

  // Fin, cut into the four ribbon colours
  const fin = new THREE.Group();
  const front: [XY, XY] = [[0.3, -3.1], [2.35, -4.75]], back: [XY, XY] = [[0.2, -4.75], [2.35, -5.35]];
  const cuts = [0, 0.4, 0.6, 0.8, 1];
  mats.s.forEach((m, i) => {
    const [a, b] = [cuts[i], cuts[i + 1]];
    const part = slab([mix(...front, a), mix(...front, b), mix(...back, b), mix(...back, a)], 0.1, m);
    fin.add(part);
  });
  fin.rotation.z = Math.PI / 2;
  root.add(fin);

  const light = (color: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color }));
    m.position.set(x, y, z);
    root.add(m);
    return m;
  };
  light("#ff2b2b", 5, 0.2, -2);
  light("#21e06a", -5, 0.2, -2);
  const beacon = light("#ffffff", 0, 0.62, 0.4);

  const paint = (l: Livery) => {
    paintBody(canvas.getContext("2d")!, l);
    skin.needsUpdate = true;
    mats.wing.color.set(l.body);
    l.stripes.forEach((s, i) => mats.s[i].color.set(s));
  };
  paint(livery);

  return {
    root,
    paint,
    tick(time: number) {
      for (const f of fans) f.rotation.z = time * 26;
      beacon.visible = time % 1.2 < 0.12;
    },
  };
}

/** The plane's outline, laid on the ground as its shadow. */
export function makeShadow() {
  const outline: XY[] = [[0, 5], [0.55, 4], [0.58, 1.4], [5, -1.75], [5, -2.35], [0.58, -1.1], [0.4, -3.6], [1.85, -4.7], [1.85, -5.05], [0, -5]];
  const mirrored = [...outline, ...outline.slice(1, -1).reverse().map(([x, z]): XY => [-x, z])];
  const g = new THREE.ShapeGeometry(new THREE.Shape(mirrored.map(([x, z]) => new THREE.Vector2(x, z))));
  g.rotateX(Math.PI / 2);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }));
}
