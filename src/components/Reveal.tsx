"use client";
import type { Map as MapLibre } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { dataStyle, HERO, photoStyle } from "@/lib/hero";
import { PALETTES, type Theme } from "@/lib/palette";

const VERT = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
const NOISE = `
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15; }`;

/* The trail: what the cursor uncovered, drifting and slowly closing again. */
const TRAIL = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D last; uniform vec2 a, b, push; uniform float aspect, t, size, power;
${NOISE}
void main(){
  vec2 q = vec2(uv.x*aspect, uv.y);
  float e = .07;
  vec2 curl = vec2(noise(q*4.+vec2(0,e)+t*.15)-noise(q*4.-vec2(0,e)+t*.15), noise(q*4.-vec2(e,0)+t*.15)-noise(q*4.+vec2(e,0)+t*.15));
  float m = texture(last, uv - curl*.012 - push*.35*texture(last,uv).r).r*.989 - .0025;
  vec2 A = vec2(a.x*aspect,a.y), B = vec2(b.x*aspect,b.y), d = B-A;
  float h = clamp(dot(q-A,d)/max(dot(d,d),1e-6),0.,1.);
  float s = smoothstep(size, size*.25, length(q-A-d*h))*power;
  o = vec4(max(m, s), 0., 0., 1.);
}`;

const SHOW = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D trail, mapA, photoA, mapB, photoB, words;
uniform float t, aspect, grow, swap, haveA, haveB, wordsOn; uniform vec2 mouse, px;
uniform vec3 page, ink, water, park, accent;
${NOISE}
vec3 plan(sampler2D s, vec2 u, float g){
  vec3 d = texture(s,u).rgb;
  vec3 c = page;
  float bld = smoothstep(.5,.95,d.b), prk = smoothstep(.1,.3,d.b)*(1.-smoothstep(.36,.6,d.b));
  c = mix(c, park, prk*g);
  c = mix(c, mix(page,ink,.07), bld*g);
  c = mix(c, water, d.g*g);
  return mix(c, mix(page,ink,.3), d.r*g);
}
void main(){
  vec2 q = vec2(uv.x*aspect, uv.y);
  float n = fbm(q*5.+t*.12);
  float raw = texture(trail,uv).r;
  float m = raw + (n-.5)*.5*smoothstep(0.,.25,raw);
  float open = smoothstep(.34,.42,m);
  float rim = smoothstep(.2,.36,m)*(1.-smoothstep(.4,.62,m));
  vec2 slope = vec2(texture(trail,uv+vec2(px.x*6.,0)).r-texture(trail,uv-vec2(px.x*6.,0)).r, texture(trail,uv+vec2(0,px.y*6.)).r-texture(trail,uv-vec2(0,px.y*6.)).r);
  vec2 drift = (mouse-.5)*-.012;
  vec2 u = (uv-.5)*.965+.5+drift;
  vec2 bent = u - slope*rim*.1;

  float far = distance(q, vec2(mouse.x*aspect, mouse.y));
  float inked = smoothstep(0.,.35, grow*2.6 - far - (n-.5)*.5);
  float edge = swap*2.7 - far + (n-.5)*.35 - .15;
  float next = swap > 0. ? smoothstep(0.,.02,edge) : 0.;
  float band = swap > 0. ? smoothstep(-.02,.0,edge)*(1.-smoothstep(.12,.5,edge)) : 0.;

  vec3 a = mix(plan(mapA,u,inked), texture(photoA,bent).rgb, open*haveA);
  vec3 b = mix(plan(mapB,u,1.), texture(photoB,bent).rgb, max(open,band)*haveB);
  vec3 c = mix(a, b, next);
  float seen = mix(open*haveA, max(open,band)*haveB, next);
  c = mix(c, accent, smoothstep(.31,.34,m)*(1.-smoothstep(.34,.37,m))*smoothstep(.04,.14,length(slope))*mix(haveA,haveB,next)*.9);
  c = mix(c, c*.8, seen);
  float w = texture(words,uv).a*wordsOn;
  o = vec4(mix(c, mix(ink, vec3(1), seen), w), 1.);
}`;

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/**
 * A street map that opens onto the aerial photo of the same streets wherever the cursor goes.
 * Two hidden maps draw the plan and the photo; a shader lays one over the other.
 * `words` is drawn by the shader too, so the letters turn white where the photo shows.
 */
export default function Reveal({ city, theme, words, onReady, onBusy }: { city: number; theme: Theme; words: React.RefObject<HTMLElement | null>; onReady: () => void; onBusy: (busy: boolean) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hidden = useRef<HTMLDivElement>(null);
  const want = useRef({ city, theme });
  const go = useRef<(i: number) => void>(() => {});
  useEffect(() => { want.current.theme = theme; }, [theme]);
  useEffect(() => { want.current.city = city; go.current(city); }, [city]);

  useEffect(() => {
    const el = canvas.current!, gl = el.getContext("webgl2", { antialias: false, alpha: false });
    if (!gl) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const program = (frag: string) => {
      const p = gl.createProgram()!;
      for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, "p");
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "shader");
      const at = new Map<string, WebGLUniformLocation | null>();
      return { p, u: (n: string) => { if (!at.has(n)) at.set(n, gl.getUniformLocation(p, n)); return at.get(n)!; } };
    };
    const trail = program(TRAIL), show = program(SHOW);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const texture = (w = 1, h = 1) => {
      const x = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return x;
    };
    const copy = (x: WebGLTexture | null, from: HTMLCanvasElement) => {
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    };
    let now = { map: texture(), photo: texture(), have: 0 }, next = { map: texture(), photo: texture(), have: 0 };
    const text = texture();
    let field = [0, 1].map(() => ({ tex: null as WebGLTexture | null, buf: gl.createFramebuffer() }));

    let w = 0, h = 0, dpr = 1, raf = 0, live = true, grow = 0, swap = 0, started = false, shown = -1, wordsOn = 0;
    const mouse = { x: 0.62, y: 0.5, px: 0.62, py: 0.5, last: -1e9, sx: 0.5, sy: 0.5 };
    const colours = structuredClone(PALETTES[want.current.theme]) as unknown as Record<string, number[]>;
    for (const k of Object.keys(colours)) colours[k] = rgb(PALETTES[want.current.theme][k as "ink"]);

    const drawWords = () => {
      const c = document.createElement("canvas"), x = c.getContext("2d")!, box = el.getBoundingClientRect();
      c.width = w; c.height = h;
      x.scale(dpr, dpr);
      words.current?.querySelectorAll<HTMLElement>("[data-line]").forEach((line) => {
        const s = getComputedStyle(line), r = line.getBoundingClientRect();
        x.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
        x.letterSpacing = s.letterSpacing;
        x.textBaseline = "alphabetic";
        const m = x.measureText(line.textContent ?? "");
        x.fillText(line.textContent ?? "", r.left - box.left, r.top - box.top + (r.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2);
      });
      copy(text, c);
    };

    let maps: { plan: MapLibre; photo: MapLibre } | null = null;
    const size = () => {
      const r = el.getBoundingClientRect();
      dpr = Math.min(devicePixelRatio || 1, 1.75);
      w = el.width = Math.round(r.width * dpr);
      h = el.height = Math.round(r.height * dpr);
      const fw = 320, fh = Math.max(2, Math.round((fw * h) / w));
      field = field.map((f) => {
        const tex = texture(fw, fh);
        gl.deleteTexture(f.tex);
        gl.bindFramebuffer(gl.FRAMEBUFFER, f.buf);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        return { tex, buf: f.buf };
      });
      drawWords();
    };

    const frame = (ms: number) => {
      if (!live) return;
      raf = requestAnimationFrame(frame);
      const t = ms / 1000, idle = ms - mouse.last > 2600;
      if (idle && !calm) { // wander by itself until someone takes over
        mouse.x += (0.6 + Math.sin(t * 0.43) * 0.3 - mouse.x) * 0.03;
        mouse.y += (0.52 + Math.sin(t * 0.71 + 1) * 0.3 - mouse.y) * 0.03;
      }
      mouse.sx += (mouse.x - mouse.sx) * 0.05; mouse.sy += (mouse.y - mouse.sy) * 0.05;
      const theme = PALETTES[want.current.theme];
      for (const k of Object.keys(colours)) { const to = rgb(theme[k as "ink"]); colours[k] = colours[k].map((v, i) => v + (to[i] - v) * 0.2); }
      if (started) { grow = Math.min(1, grow + (calm ? 1 : 0.008)); wordsOn = 1; }
      if (swap > 0) {
        swap = Math.min(1, swap + (calm ? 1 : 0.0095));
        if (swap >= 1) { [now, next] = [next, now]; next.have = 0; swap = 0; onBusy(false); if (want.current.city !== shown) go.current(want.current.city); }
      }
      gl.useProgram(trail.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, field[0].tex);
      gl.bindFramebuffer(gl.FRAMEBUFFER, field[1].buf);
      gl.viewport(0, 0, 320, Math.max(2, Math.round((320 * h) / w)));
      gl.uniform1i(trail.u("last"), 0);
      gl.uniform2f(trail.u("a"), mouse.px, mouse.py); gl.uniform2f(trail.u("b"), mouse.x, mouse.y);
      gl.uniform2f(trail.u("push"), (mouse.x - mouse.px) * 0.6, (mouse.y - mouse.py) * 0.6);
      gl.uniform1f(trail.u("aspect"), w / h); gl.uniform1f(trail.u("t"), t);
      gl.uniform1f(trail.u("size"), w > h ? 0.34 : 0.22); gl.uniform1f(trail.u("power"), grow > 0.35 ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      field.reverse();
      mouse.px = mouse.x; mouse.py = mouse.y;

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.useProgram(show.p);
      [field[0].tex, now.map, now.photo, next.map, next.photo, text].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); });
      ["trail", "mapA", "photoA", "mapB", "photoB", "words"].forEach((n, i) => gl.uniform1i(show.u(n), i));
      gl.activeTexture(gl.TEXTURE0);
      const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2);
      const f: Record<string, number> = { t, aspect: w / h, grow: ease(grow), swap: swap && Math.max(0.001, ease(swap)), haveA: now.have, haveB: next.have, wordsOn };
      for (const k in f) gl.uniform1f(show.u(k), f[k]);
      gl.uniform2f(show.u("mouse"), mouse.sx, mouse.sy);
      gl.uniform2f(show.u("px"), 1 / 320, w / h / 320);
      for (const k of ["page", "ink", "water", "park", "accent"]) gl.uniform3fv(show.u(k), colours[k]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (started && grow > 0 && !el.dataset.on) { el.dataset.on = "true"; onReady(); }
    };

    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      if (e.clientY < r.top) return;
      mouse.x = (e.clientX - r.left) / r.width; mouse.y = 1 - (e.clientY - r.top) / r.height;
      if (performance.now() - mouse.last > 2600) { mouse.px = mouse.x; mouse.py = mouse.y; }
      mouse.last = performance.now();
    };
    const zoom = () => (el.clientWidth > 700 ? 15.4 : 15.1);

    (async () => {
      const lib = await import("maplibre-gl");
      await document.fonts.ready;
      if (!live || !hidden.current) return;
      lib.setWorkerUrl(`${location.origin}/map/maplibre-gl-worker.mjs`);
      size();
      const [a, b] = [...hidden.current.children] as HTMLElement[];
      const make = (container: HTMLElement, i: number, style: ReturnType<typeof dataStyle>) =>
        new lib.Map({ container, style, center: [HERO[i].lon, HERO[i].lat], zoom: zoom(), interactive: false, attributionControl: false, fadeDuration: 0, pixelRatio: dpr });
      /* Read the map's canvas in its own render event, before the browser clears it. */
      const grab = (m: MapLibre, into: () => WebGLTexture | null) => new Promise<void>((done) => {
        m.once("idle", () => { m.once("render", () => { if (live) copy(into(), m.getCanvas()); done(); }); m.triggerRepaint(); });
      });
      const first = want.current.city;
      shown = first;
      maps = { plan: make(a, first, dataStyle()), photo: make(b, first, photoStyle(HERO[first])) };
      const target = now;
      void grab(maps.photo, () => target.photo).then(() => { target.have = 1; });
      await grab(maps.plan, () => target.map);
      if (!live) return;
      started = true;

      go.current = async (i) => {
        if (!maps || i === shown || swap > 0) return;
        shown = i;
        onBusy(true);
        const c = HERO[i], view = { center: [c.lon, c.lat] as [number, number], zoom: zoom() }, into = next;
        maps.plan.jumpTo(view);
        maps.photo.jumpTo(view);
        maps.photo.setStyle(photoStyle(c));
        await Promise.all([grab(maps.plan, () => into.map), grab(maps.photo, () => into.photo)]);
        into.have = 1;
        swap = 0.0001;
      };
      if (want.current.city !== shown) go.current(want.current.city);
    })().catch(() => {});

    let wait = 0;
    const resize = () => {
      clearTimeout(wait);
      wait = window.setTimeout(() => {
        if (!maps) return;
        size();
        const { plan, photo } = maps, into = now;
        for (const [m, x] of [[plan, () => into.map], [photo, () => into.photo]] as const) { m.resize(); m.once("idle", () => { m.once("render", () => live && copy(x(), m.getCanvas())); m.triggerRepaint(); }); }
      }, 200);
    };
    raf = requestAnimationFrame(function begin(ms) { if (w) frame(ms); else if (live) raf = requestAnimationFrame(begin); });
    addEventListener("pointermove", move, { passive: true });
    addEventListener("resize", resize);
    return () => {
      live = false;
      cancelAnimationFrame(raf); clearTimeout(wait);
      removeEventListener("pointermove", move); removeEventListener("resize", resize);
      go.current = () => {};
      maps?.plan.remove(); maps?.photo.remove();
    };
    // Set up once; later changes go through the refs above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden">
      <div ref={hidden} className="pointer-events-none invisible absolute inset-0"><div className="!absolute inset-0" /><div className="!absolute inset-0" /></div>
      <canvas ref={canvas} className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-700 data-on:opacity-100" />
    </div>
  );
}
