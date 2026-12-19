// Browsers may block audio on a direct birthday-page visit. Keep the visuals independent.
export function createConfettiSound() {
  let context: AudioContext | undefined;
  try {
    context = new AudioContext();
    const sound = instrument(context);
    void context.resume().catch(sound.stop);
    return sound;
  } catch {
    void context?.close();
    return undefined;
  }
}

function instrument(ctx: AudioContext) {
  const bus = ctx.createGain();
  const master = ctx.createGain();
  master.gain.value = 0.86;
  bus.connect(master);
  master.connect(ctx.destination);

  // A short stereo room gives the chimes a shared tail without loading audio files.
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const room = ctx.createConvolver();
  const impulse = ctx.createBuffer(2, ctx.sampleRate * 1.85, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < data.length; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 4;
  }
  room.buffer = impulse;
  const wet = ctx.createGain();
  wet.gain.value = 0.34;
  bus.connect(room).connect(wet).connect(master);

  // A birthday visit can precede the first user gesture. Only retry while the cue is active.
  function unlock() {
    if (!stopped && ctx.state === 'suspended') void ctx.resume().catch(stop);
  }

  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    window.removeEventListener('click', unlock);
    window.removeEventListener('keydown', unlock);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.009);
    window.setTimeout(() => void ctx.close(), 65);
  }

  function voice(
    source: AudioScheduledSourceNode,
    output: AudioNode,
    at: number,
    attack: number,
    length: number,
    volume: number,
    pan: number,
    endPan = pan
  ) {
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(volume, at + attack);
    envelope.gain.exponentialRampToValueAtTime(
      volume * 0.024,
      at + attack + (length - attack) * 0.8
    );
    envelope.gain.linearRampToValueAtTime(0, at + length);
    const position = ctx.createStereoPanner();
    position.pan.setValueAtTime(pan, at);
    position.pan.linearRampToValueAtTime(endPan, at + length);
    output.connect(envelope).connect(position).connect(bus);
    source.start(at);
    source.stop(at + length);
  }

  function air(
    low: number,
    high: number,
    duration: number,
    volume: number,
    pan: number,
    endPan = pan,
    attack = 0.025
  ) {
    if (stopped) return;
    const at = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.playbackRate.value = 0.88 + Math.random() * 0.16;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.78;
    filter.frequency.setValueAtTime(low, at);
    filter.frequency.exponentialRampToValueAtTime(high, at + duration);
    source.connect(filter);
    voice(source, filter, at, attack, duration, volume, pan, endPan);
  }

  function tone(
    hz: number,
    endHz: number,
    volume: number,
    duration: number,
    pan: number,
    delay = 0
  ) {
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(endHz, at + duration * 0.55);
    voice(osc, osc, at, 0.016, duration, volume, pan);
  }

  // D major pentatonic keeps the overlapping left and right responses consonant.
  const notes = [293.66, 369.99, 440, 493.88, 587.33, 739.99, 880, 987.77, 1174.66];
  function chime(note: number, pan: number, volume = 0.09) {
    if (stopped) return;
    const hz = notes[note];
    tone(hz, hz, volume, 2.25, pan);
    tone(hz * 1.004, hz * 1.002, volume * 0.29, 2.5, -pan, 0.028);
    tone(hz * 2.003, hz * 2, volume * 0.28, 1.05, pan, 0.006);
    tone(hz * 3.98, hz * 3.98, volume * 0.09, 0.36, pan, 0.012);
  }

  function bloom(x: number, size: number, note: number) {
    if (stopped) return;
    const pan = (x - 0.5) * 1.5;
    air(480, 125, 0.82, 0.48 * size, pan);
    tone(94, 48, 0.11 * size, 0.68, pan);
    chime(note, pan, 0.105 * size);
    air(5600, 1600, 1.18, 0.03 * size, pan, pan * 0.6, 0.115);
  }

  let lastBurst = -Infinity;
  function burst(birthday: boolean) {
    if (stopped) return;
    if (birthday && ctx.state === 'suspended') {
      window.addEventListener('click', unlock, { once: true });
      window.addEventListener('keydown', unlock, { once: true });
    }
    // Limit overlapping attacks during rapid clicks without throttling the paper.
    const elapsed = ctx.currentTime - lastBurst;
    if (!birthday && elapsed < 0.1) return;
    lastBurst = ctx.currentTime;
    const level = elapsed < 0.5 ? 0.48 : 1;
    air(1800, 4600, 0.38, 0.125 * level, -0.24, 0.24, 0.045);
    if (!birthday) return;

    const phrase = [0, 1, 2, 4];
    phrase.forEach((note, i) => {
      const hz = notes[note];
      const delay = i * 0.2;
      const pan = i % 2 ? 0.22 : -0.22;
      tone(hz, hz, 0.087 * level, 1.42, pan, delay);
      tone(hz * 2.005, hz * 2, 0.022 * level, 0.48, pan, delay);
      tone(hz * 3, hz * 3, 0.009 * level, 0.19, pan, delay);
    });
  }

  return { air, chime, bloom, burst, stop };
}
