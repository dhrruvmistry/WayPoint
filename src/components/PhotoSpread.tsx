"use client";
import { useEffect, useRef } from "react";
import { DESTINATIONS } from "@/lib/destinations";

const VERT = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
const NOISE = `
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15; }`;

const SHOW = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D now, next; uniform float t, aspect, swap, nowA, nextA; uniform vec2 mouse, from, nextF;
${NOISE}
vec2 fit(vec2 u, float a){ float r = aspect/a; return r > 1. ? vec2(u.x,(u.y-.5)/r+.5) : vec2((u.x-.5)*r+.5,u.y); }
vec2 inside(vec2 u){ return 1.-abs(1.-mod(u,2.)); }
void main(){
  vec2 q = vec2(uv.x*aspect, uv.y);
  float n = fbm(q*4.+t*.1);
  vec2 u = (uv-.5)*(.94+.02*sin(t*.12))+.5-(mouse-.5)*.018;
  vec3 c = texture(now, fit(u,nowA)).rgb;
  if(swap > 0.){
    float d = distance(q, vec2(from.x*aspect,from.y)), reach = length(vec2(aspect,1.));
    float front = swap*(reach+.7) - d + (n-.5)*.55 - .3;
    float k = smoothstep(0.,.1,front), wave = smoothstep(-.18,.04,front)*(1.-smoothstep(.04,.6,front));
    vec2 dir = normalize(uv-from+1e-4);
    vec2 slide = (nextF - fit(from,nextA))*(1.-smoothstep(0.,.85,swap));
    vec3 nx = texture(next, inside(fit((u-.5)*(1.-.12*(1.-smoothstep(0.,.9,front)))+.5-dir*wave*.05, nextA)+slide)).rgb;
    c = mix(mix(c, texture(now, fit(u+dir*wave*.07,nowA)).rgb, step(.001,wave)), nx, k);
  }
  o = vec4(c,1.);
}`;

type Picture = { tex: WebGLTexture; aspect: number; focus: [number, number] };
/** Focus points, counted from the bottom as WebGL does. */
const focusOf = (src: string): [number, number] => { const f = DESTINATIONS.find((d) => d.src === src)?.focus; return f ? [f[0], 1 - f[1]] : [0.5, 0.5]; };

/**
 * The photo behind the page. A new `photo` spreads out from the last place touched.
 */
export default function PhotoSpread({ photo }: { photo: string | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const want = useRef(photo);
  const update = useRef(() => {});
  useEffect(() => { want.current = photo; update.current(); }, [photo]);

  useEffect(() => {
    const el = canvas.current!, gl = el.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const program = (frag: string) => {
      const p = gl.createProgram()!, at = new Map<string, WebGLUniformLocation | null>();
      for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, "p");
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "shader");
      return { p, u: (n: string) => { if (!at.has(n)) at.set(n, gl.getUniformLocation(p, n)); return at.get(n)!; } };
    };
    const show = program(SHOW);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const texture = (w: number, h: number, data: Uint8Array | null = null) => {
      const x = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return x;
    };
    const plain: Picture = { tex: texture(1, 1, new Uint8Array([70, 80, 82, 255])), aspect: 1.5, focus: [0.5, 0.5] };
    const loaded = new Map<string, Promise<Picture>>();
    const load = (src: string | null) => {
      if (!src) return Promise.resolve(plain);
      let p = loaded.get(src);
      if (!p) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = src;
        p = img.decode().then(() => {
          const tex = texture(1, 1);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          return { tex, aspect: img.naturalWidth / img.naturalHeight, focus: focusOf(src) };
        }).catch(() => { loaded.delete(src); return plain; });
        loaded.set(src, p);
      }
      return p;
    };

    let live = true, seen = true, raf = 0, w = 0, h = 0, swap = 0, before = 0;
    let now: Picture | null = null, next = plain, showing: string | null | undefined;
    const mouse = { x: 0.5, y: 0.5, sx: 0.5, sy: 0.5, last: -1e9 }, from = { x: 0.5, y: 0.5 };

    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.75);
      w = el.width = Math.max(2, Math.round(el.clientWidth * dpr));
      h = el.height = Math.max(2, Math.round(el.clientHeight * dpr));
    };
    update.current = () => {
      const photo = want.current;
      if (photo === showing || swap > 0) return;
      load(photo).then((p) => {
        if (!live || want.current !== photo || swap > 0 || photo === showing) return;
        showing = photo;
        if (!now) { now = p; return; }
        const used = performance.now() - mouse.last < 4000;
        from.x = used ? mouse.x : 0.5; from.y = used ? mouse.y : 0.45;
        next = p; swap = 0.0001;
      });
    };

    const frame = (ms: number) => {
      if (!live) return;
      raf = requestAnimationFrame(frame);
      if (!now || !seen) { before = ms; return; }
      const t = ms / 1000, step = Math.min(3, (ms - before) / 16.7 || 1);
      before = ms;
      mouse.sx += (mouse.x - mouse.sx) * 0.14 * step; mouse.sy += (mouse.y - mouse.sy) * 0.14 * step;
      if (swap > 0) {
        swap = calm ? 1 : Math.min(1, swap + 0.0105 * step);
        if (swap >= 1) { now = next; swap = 0; update.current(); }
      }

      gl.viewport(0, 0, w, h);
      gl.useProgram(show.p);
      ([["now", now.tex], ["next", next.tex]] as const).forEach(([n, x], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(show.u(n), i); });
      const ease = swap < 0.5 ? 2 * swap * swap : 1 - (2 - 2 * swap) ** 2 / 2;
      const f = { t: calm ? 0 : t, aspect: w / h, swap: swap && Math.max(0.0001, ease), nowA: now.aspect, nextA: next.aspect };
      for (const [k, v] of Object.entries(f)) gl.uniform1f(show.u(k), v);
      gl.uniform2f(show.u("mouse"), mouse.sx, mouse.sy);
      gl.uniform2f(show.u("from"), from.x, from.y);
      gl.uniform2f(show.u("nextF"), ...next.focus);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      el.dataset.on = "true";
    };

    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) / r.width; mouse.y = 1 - (e.clientY - r.top) / r.height;
      mouse.last = performance.now();
    };
    size();
    update.current();
    let wait = 0;
    const box = new ResizeObserver(() => { clearTimeout(wait); wait = window.setTimeout(size, 120); });
    const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    box.observe(el); view.observe(el);
    raf = requestAnimationFrame(frame);
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerdown", move, { passive: true });
    return () => {
      live = false;
      cancelAnimationFrame(raf); clearTimeout(wait);
      box.disconnect(); view.disconnect();
      removeEventListener("pointermove", move); removeEventListener("pointerdown", move);
      update.current = () => {};
    };
  }, []);

  return <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-500 data-on:opacity-100" />;
}
