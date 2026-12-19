import Color from 'color';
import confetti from 'canvas-confetti';
import { createConfettiSound } from './confettiSound';

// Precentered paths skip the library's pixel scan. Its runtime expects a six-number
// matrix here, despite the DOMMatrix declaration in @types/canvas-confetti.
function paper(path: string, fallback: confetti.Shape): confetti.Shape {
  if (typeof Path2D === 'undefined' || typeof DOMMatrix === 'undefined') return fallback;
  return confetti.shapeFromPath({
    path,
    matrix: [1, 0, 0, 1, 0, 0] as unknown as DOMMatrix,
  });
}

type ConfettiMode = 'normal' | 'birthday' | 'show';
type Cannon = ReturnType<typeof confetti.create>;
type Schedule = (callback: () => void, delay: number) => void;

let play: ReturnType<typeof createPlayer> | undefined;

export function fireConfetti(mode: ConfettiMode = 'normal'): void {
  play ??= createPlayer();
  play(mode);
}

function createPlayer() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const timers = new Set<number>();
  let cannon: Cannon | undefined;
  let sound: ReturnType<typeof createConfettiSound>;

  let shortSound: ReturnType<typeof createConfettiSound>;
  let releaseTimer: number | undefined;

  function releaseShortSound() {
    window.clearTimeout(releaseTimer);
    shortSound?.stop();
    shortSound = undefined;
  }

  const schedule: Schedule = (callback, delay) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      callback();
    }, delay);
    timers.add(id);
  };

  function stop() {
    timers.forEach((id) => window.clearTimeout(id));
    timers.clear();
    releaseShortSound();
    sound?.stop();
    sound = undefined;
    cannon?.reset();
    cannon = undefined;
  }

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') stop();
  });
  reduced.addEventListener('change', stop);
  document.addEventListener('visibilitychange', stop);

  return (mode: ConfettiMode) => {
    if (reduced.matches || document.hidden) return;
    // All triggers share one canvas without interrupting earlier bursts.
    cannon ??= confetti.create(undefined, { resize: true, disableForReducedMotion: true });
    if (mode !== 'show') {
      launchNormal(cannon, schedule, scene());
      shortSound ??= createConfettiSound();
      shortSound?.burst(mode === 'birthday');
      window.clearTimeout(releaseTimer);
      releaseTimer = window.setTimeout(releaseShortSound, 2800);
      return;
    }
    sound?.stop();
    sound = createConfettiSound();
    launchShow(cannon, schedule, scene(), sound);
    const current = sound;
    if (current)
      schedule(() => {
        current.stop();
        if (sound === current) sound = undefined;
      }, 19000);
  };
}

function scene() {
  const strip = paper('M-3 -8 H3 V8 H-3 Z', 'square');
  const ribbon = paper('M-4 -17 C10 -6 -8 5 5 16 L2 18 C-12 6 6 -5 -7 -15 Z', 'square');
  const dark = document.documentElement.dataset.theme === 'dark';
  const accent =
    getComputedStyle(document.documentElement).getPropertyValue('--ifm-color-primary').trim() ||
    '#1d9bf0';
  const width = window.innerWidth;
  const height = window.innerHeight;
  const compact = width < 640;

  return { strip, ribbon, dark, accent, width, height, compact };
}

type Scene = ReturnType<typeof scene>;

function launchNormal(
  cannon: Cannon,
  schedule: Schedule,
  { strip, ribbon, dark, accent, width, height, compact }: Scene
) {
  const tint = Color(accent)
    .mix(Color('#fff'), dark ? 0.38 : 0.26)
    .hex();
  const gold = dark ? '#E8C77E' : '#C9A45C';
  const silver = dark ? '#D5DCE6' : '#A8B2C1';
  const colors = [tint, silver, tint, gold, tint, silver, tint, tint, silver, tint].flatMap(
    (color) => [accent, color]
  );
  // Aim both fans at the upper third, even on a tall phone.
  const dx = width * 0.37;
  const dy = height * 0.65;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const velocity = Math.min(78, Math.hypot(dx, dy) * 0.069 + 5);
  const spread = compact ? 25 : 40;

  // Continue the palette across bursts so partial cycles don't favor the first colors.
  let offset = 0;
  function fans(options: confetti.Options & { particleCount: number }) {
    const palette = options.colors ?? colors;
    for (const left of [true, false]) {
      cannon({
        zIndex: 10000,
        origin: { x: left ? 0.015 : 0.985, y: 0.86 },
        angle: left ? angle : 180 - angle,
        decay: 0.934,
        drift: left ? 0.32 : -0.32,
        ...options,
        colors: palette.map((_, i) => palette[(offset + i) % palette.length]),
      });
      offset += options.particleCount;
    }
  }

  function launchPaper() {
    const shapes: confetti.Shape[] = [strip, strip, strip, 'square'];
    fans({
      shapes,
      spread,
      particleCount: compact ? 25 : 50,
      startVelocity: velocity,
      gravity: 0.84,
      scalar: compact ? 0.72 : 0.9,
      ticks: 154,
    });
    fans({
      shapes,
      spread: spread * 1.12,
      particleCount: compact ? 25 : 50,
      startVelocity: velocity * 0.88,
      gravity: 0.98,
      scalar: compact ? 1 : 1.28,
      ticks: 175,
    });
  }

  function launchRibbons() {
    fans({
      shapes: [ribbon],
      colors: [accent, accent, accent, accent, accent, accent, accent, gold],
      spread: spread * 0.88,
      particleCount: compact ? 10 : 20,
      startVelocity: velocity * 0.87,
      gravity: 0.68,
      scalar: compact ? 0.85 : 1.1,
      ticks: 196,
    });
  }

  launchPaper();
  schedule(launchRibbons, 200);
}

function launchShow(
  cannon: Cannon,
  schedule: Schedule,
  { strip, ribbon, dark, accent, width, height, compact }: Scene,
  sound: ReturnType<typeof createConfettiSound>
) {
  // Keep neighboring hues together in moving jets, then mix the full spectrum at the finale.
  const warm = ['#ff244d', '#ff5326', '#ff8514'];
  const gilded = dark ? ['#ff9524', '#ffcf21', '#fff073'] : ['#f76b00', '#ffad00', '#f4d000'];
  const green = dark ? ['#b5ff23', '#2ef965', '#00eec0'] : ['#89d400', '#00bf44', '#00bf92'];
  const cool = dark ? ['#00edff', '#18baff', '#547aff'] : ['#00cde5', '#0094ff', '#284aff'];
  const violet = ['#7946ff', '#b42bff', '#fa21b9', '#ff2878'];
  const bands = [warm, gilded, green, cool, violet];
  const colors = [accent, ...bands.flat(), accent];
  const paperShapes: confetti.Shape[] = [strip, strip, strip, 'square', ribbon];
  // Target a point in viewport coordinates, but calculate the flight in pixels.
  function fire(
    x: number,
    y: number,
    dx: number,
    dy: number,
    count: number,
    palette: string[],
    options: confetti.Options
  ) {
    const horizontal = dx * width;
    const vertical = dy * height;
    cannon({
      zIndex: 10000,
      origin: { x, y },
      angle: (Math.atan2(vertical, horizontal) * 180) / Math.PI,
      startVelocity: Math.min(98, Math.hypot(horizontal, vertical) * 0.069 + 5),
      decay: 0.934,
      particleCount: compact ? count / 2 : count,
      colors: palette,
      shapes: paperShapes,
      scalar: compact ? 0.87 : 1.12,
      gravity: 0.98,
      ticks: 136,
      ...options,
    });
  }

  function sequence(start: number, interval: number, beats: number, play: (i: number) => void) {
    for (let i = 0; i < beats; i++) {
      const delay = start + i * interval;
      if (delay === 0) play(i);
      else schedule(() => play(i), delay);
    }
  }

  const unit = Math.min(width * 0.42, height * 0.34);
  const gold = [gilded[1], gilded[2], gilded[0]];
  const signature = [accent, accent, ...gilded];

  // Trace a decelerating ascent with short-lived paper so the burst meets its tip.
  function lift(at: number, x: number, y: number, palette: string[], size: number, note: number) {
    sequence(at, 42, 14, (i) => {
      if (i === 0) sound?.air(490, 2000, 0.77, 0.16 * size, x - 0.5, (x - 0.5) * 1.6, 0.43);
      const u = i / 14;
      fire(x + (0.5 - x) * 0.48 * (1 - u), y + (1 - y) * (1 - u) ** 1.65, 0, 0.1, 8, gold, {
        spread: 28,
        startVelocity: 5,
        decay: 0.82,
        gravity: 0.46,
        shapes: ['square'],
        scalar: 0.68,
        ticks: 23,
      });
    });
    schedule(() => bloom(x, y, palette, size, note), at + 588);
  }

  function bloom(x: number, y: number, palette: string[], size: number, note: number) {
    sound?.bloom(x, size, note);
    const speed = unit * size * 0.078;
    // Narrow spokes break into a softer inner cloud as the outer paper falls away.
    for (let j = 0; j < 16; j++) {
      fire(x, y, 0, 0, 12, palette, {
        angle: j * 22.5,
        spread: 6,
        startVelocity: speed,
        decay: 0.919,
        gravity: 0.58,
        shapes: [strip, 'square'],
        ticks: 84,
      });
    }
    schedule(
      () =>
        fire(x, y, 0, 0, 68, gold, {
          spread: 360,
          startVelocity: speed * 0.52,
          decay: 0.9,
          shapes: [ribbon, strip],
          gravity: 0.84,
          ticks: 98,
        }),
      115
    );
  }

  // A central motif, answered first on the left and then on the right.
  lift(0, 0.5, 0.32, signature, 1, 0);
  lift(1130, 0.25, 0.42, cool, 0.73, 2);
  lift(1640, 0.75, 0.36, violet, 0.82, 4);

  // Cool and warm waves chase each other across the foot of the page.
  for (const [pass, start] of [3120, 4780].entries()) {
    const palette = pass === 0 ? [green, cool, violet] : [violet, warm, gilded];
    sequence(start, 86, 16, (i) => {
      if (i === 0)
        sound?.air(540, 1800, 1.58, 0.12, pass === 0 ? -0.8 : 0.8, pass === 0 ? 0.8 : -0.8, 0.77);
      if (i % 5 === 0)
        sound?.chime(
          pass === 0 ? 2 + i / 5 : 6 - i / 5,
          (pass === 0 ? 1 : -1) * (i / 15 - 0.5),
          0.043
        );
      const u = i / 15;
      const x = 0.05 + 0.9 * (pass === 0 ? u : 1 - u);
      fire(
        x,
        1,
        pass === 0 ? 0.095 : -0.095,
        0.38 + 0.42 * Math.sin(Math.PI * u),
        68,
        palette[Math.floor((i * 3) / 16)],
        {
          spread: compact ? 10 : 16,
          ticks: 88,
          gravity: 1.18,
        }
      );
    });
  }

  // Fold both waves towards one point, then let the gold linger on its own.
  sequence(6330, 100, 9, (i) => {
    if (i === 0) {
      sound?.air(520, 1650, 1.44, 0.095, -0.85, 0, 0.91);
      sound?.air(640, 1750, 1.44, 0.095, 0.85, 0, 0.91);
    }
    const u = i / 8;
    for (const side of [-1, 1]) {
      fire(
        0.5 + side * 0.48,
        0.92,
        -side * (0.14 + 0.34 * u),
        0.38 + 0.26 * u,
        54,
        side < 0 ? cool : warm,
        {
          spread: 12,
          ticks: 74,
          gravity: 0.84,
        }
      );
    }
  });
  schedule(() => bloom(0.5, 0.34, gilded, 1.24, 1), 7560);
  sequence(8050, 78, 12, (i) => {
    if (i === 0) sound?.air(5400, 1600, 1.8, 0.058, 0, 0, 0.36);
    if (i % 3 === 0) sound?.chime(8 - i / 3, i % 2 ? 0.45 : -0.45, 0.035);
    for (const side of [-1, 1]) {
      fire(
        0.5 + (side * (i + 0.5)) / 26,
        0.13 + 0.17 * (i / 12) ** 2,
        side * 0.04,
        -0.04,
        14,
        gold,
        {
          shapes: [ribbon, strip],
          spread: 44,
          gravity: 1.05,
          scalar: compact ? 0.84 : 1.08,
          ticks: 115,
        }
      );
    }
  });

  // Reprise the opening in pairs, compressing the gaps before the final chord.
  for (const [i, at] of [10200, 11100, 11720].entries()) {
    for (const side of [-1, 1]) {
      lift(
        at,
        0.5 + side * (0.34 - i * 0.105),
        0.48 - i * 0.11,
        [green, cool, violet][i],
        0.64 + i * 0.09,
        (side < 0 ? 0 : 2) + i
      );
    }
  }
  sequence(12800, 390, 5, (beat) => {
    sound?.air(560, 1400, 0.58, 0.13, 0, 0, 0.09);
    sound?.chime([0, 2, 3, 4, 6][beat], 0, 0.07);
    for (let lane = 0; lane < 5; lane++) {
      const x = 0.1 + lane * 0.2;
      fire(x, 1, (0.5 - x) * (beat % 2 ? 0.65 : 0.1), 0.4 + beat * 0.095, 68, bands[lane], {
        spread: compact ? 14 : 23,
        ticks: 100,
        gravity: 1.1,
      });
    }
  });
  sequence(14540, 90, 8, (i) => {
    if (i === 0) sound?.air(500, 2140, 1.27, 0.18, 0, 0, 0.76);
    for (const side of [-1, 1]) {
      fire(0.5 + side * 0.49, 0.86 - i * 0.07, -side * 0.48, 0.54 - i * 0.07, 52, colors, {
        spread: 14,
        ticks: 78,
        gravity: 0.52,
      });
    }
  });
  schedule(() => bloom(0.5, 0.35, colors, 1.38, 0), 15550);
  schedule(() => {
    sound?.air(2000, 360, 1.65, 0.12, 0);
    sound?.chime(2, -0.4);
    sound?.chime(5, 0.4);
    schedule(() => sound?.chime(8, 0, 0.045), 165);
    for (const side of [-1, 1]) {
      fire(0.5 + side * 0.48, 0.92, -side * 0.35, 0.71, 210, colors, {
        spread: compact ? 30 : 50,
        gravity: 0.9,
        ticks: 146,
      });
      fire(0.5 + side * 0.48, 0.92, -side * 0.34, 0.63, 64, signature, {
        shapes: [ribbon],
        spread: 34,
        gravity: 0.72,
        ticks: 181,
      });
    }
  }, 15860);
}
