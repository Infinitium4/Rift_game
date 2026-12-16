let ctx: AudioContext | undefined;
export function unlock() {
  if (!window.AudioContext) return;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
}
export function tone(
  start: number,
  end: number,
  duration: number,
  volume = 0.07,
  type: OscillatorType = "triangle",
) {
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime,
    osc = ctx.createOscillator(),
    gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(start, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + duration);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration);
}

const noise = new Map<boolean, AudioBuffer>();
export function impact(ice: boolean, damage: number) {
  tone(ice ? 220 : 128, 34, 0.21, 0.15, "triangle");
  if (ice) {
    tone(1630, 670, 0.13, 0.048, "sine");
    tone(2210, 1120, 0.22, 0.026, "sine");
  }
  if (!ctx) return;
  let buffer = noise.get(ice);
  if (!buffer) {
    const length = ice ? 0.085 : 0.24;
    buffer = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * length),
      ctx.sampleRate,
    );
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
    noise.set(ice, buffer);
  }
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  source.buffer = buffer;
  filter.type = ice ? "highpass" : "lowpass";
  filter.frequency.value = ice ? 3200 : 720;
  gain.gain.value = 0.18 + damage * 0.009;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
}
