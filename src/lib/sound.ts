/** Cabin sounds made in the browser: a low engine hum and the two-note chime. Only ever on when asked for. */
let ctx: AudioContext | null = null;
let hum: { gain: GainNode; filter: BiquadFilterNode } | null = null;

export function engine(on: boolean) {
  if (!on) { if (hum && ctx) hum.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.4); return; }
  ctx ??= new AudioContext();
  void ctx.resume();
  if (!hum) {
    const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) d[i] = (last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02) * 3.2;
    const source = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
    const filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 260 });
    const gain = new GainNode(ctx, { gain: 0 });
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    hum = { gain, filter };
  }
  hum.gain.gain.setTargetAtTime(0.32, ctx.currentTime, 1.1);
}
export const throttle = (speed: number) => { if (hum && ctx) hum.filter.frequency.setTargetAtTime(170 + speed * 0.32, ctx.currentTime, 0.5); };
export function chime() {
  if (!ctx) return;
  [[659.3, 0], [523.3, 0.42]].forEach(([f, at]) => {
    const o = new OscillatorNode(ctx!, { frequency: f }), g = new GainNode(ctx!, { gain: 0 });
    const t = ctx!.currentTime + at;
    g.gain.linearRampToValueAtTime(0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 1.3);
    o.connect(g).connect(ctx!.destination);
    o.start(t); o.stop(t + 1.4);
  });
}
