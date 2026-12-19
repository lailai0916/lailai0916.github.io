import Color from 'color';
import confetti from 'canvas-confetti';

// Precentered paths skip the library's pixel scan. Its runtime expects a six-number
// matrix here, despite the DOMMatrix declaration in @types/canvas-confetti.
function paper(path: string, fallback: confetti.Shape): confetti.Shape {
  if (typeof Path2D === 'undefined' || typeof DOMMatrix === 'undefined') return fallback;
  return confetti.shapeFromPath({
    path,
    matrix: [1, 0, 0, 1, 0, 0] as unknown as DOMMatrix,
  });
}

type ConfettiMode = 'normal' | 'show';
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
    const launch = mode === 'show' ? launchShow : launchNormal;
    launch(cannon, schedule, scene());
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
  { strip, ribbon, dark, accent, width, height, compact }: Scene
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

  // Open from the corners, then sweep two narrow jets through each other.
  sequence(0, 540, 4, (i) => {
    for (const side of [1, -1]) {
      const x = side === 1 ? 0.015 : 0.985;
      fire(x, 0.88, side * (0.26 + i * 0.09), 0.65, 112, colors, { spread: compact ? 26 : 44 });
      schedule(
        () =>
          fire(
            x,
            0.88,
            side * 0.36,
            0.57,
            24,
            [accent, ...bands[(i + (side === 1 ? 0 : 2)) % bands.length]],
            {
              shapes: [ribbon],
              spread: 24,
              gravity: 0.72,
              ticks: 168,
            }
          ),
        175
      );
    }
  });
  sequence(2100, 170, 14, (i) => {
    const wave = Math.sin((i * Math.PI) / 13);
    for (const side of [1, -1]) {
      fire(
        side === 1 ? 0.04 : 0.96,
        0.9,
        side * (0.32 + 0.41 * wave),
        0.74 - 0.39 * wave,
        48,
        side === 1 ? cool : warm,
        { spread: 12, ticks: 100 }
      );
    }
  });

  // Chase a wave along the bottom edge and reverse it on the return pass.
  sequence(4620, 100, 28, (i) => {
    const u = (i % 14) / 13;
    const x = 0.06 + 0.88 * (i < 14 ? u : 1 - u);
    fire(
      x,
      1,
      (0.5 - x) * 0.25,
      0.5 + 0.33 * Math.sin(Math.PI * u),
      58,
      bands[Math.floor((i / 14) * bands.length) % bands.length],
      {
        spread: compact ? 12 : 20,
        ticks: 115,
      }
    );
  });

  // The first curtain falls in gold, the second opens into mirrored rainbow bands.
  sequence(7480, 110, 20, (i) => {
    const distance = 0.02 + (0.46 * (i % 10)) / 9;
    for (const side of [1, -1]) {
      fire(
        0.5 + side * distance,
        0,
        side * 0.045,
        -0.23,
        32,
        i < 10 ? gilded : bands[Math.floor((i - 10) / 2)],
        {
          shapes: [ribbon, strip],
          spread: 58,
          gravity: 1.36,
          drift: side * 0.3,
          ticks: 162,
        }
      );
    }
  });

  // Stagger compact bursts across the upper half before the final broadside.
  sequence(9880, 300, 9, (i) => {
    const x = 0.5 + (i % 2 === 0 ? -1 : 1) * (4 - Math.floor(i / 2)) * 0.095;
    fire(x, 0.32 + 0.11 * Math.sin(i * 1.9), 0, 0.26, 106, bands[(i * 2) % bands.length], {
      spread: 360,
      startVelocity: Math.min(32, width * 0.035),
      decay: 0.91,
      gravity: 1.18,
      ticks: 115,
    });
  });
  sequence(12600, 350, 8, (i) => {
    for (let j = 0; j < 5; j++) {
      const x = 0.06 + j * 0.22;
      fire(
        x,
        1,
        (0.5 - x) * (i % 2 ? 0.95 : 0.28),
        0.65 + 0.14 * Math.cos(i + j),
        56,
        i >= 6 ? colors : bands[(j + i) % bands.length],
        { spread: compact ? 20 : 31, ticks: i >= 6 ? 184 : 124, gravity: i >= 6 ? 0.76 : 1 }
      );
    }
  });

  // Each pass leaves a narrow overhead trail followed by a descending row of bursts.
  for (const [pass, start] of [460, 3700, 7640, 11000].entries()) {
    const direction = pass % 2 ? -1 : 1;
    const palette = [violet, green, cool, warm][pass];
    sequence(start, 85, 18, (i) => {
      const x = 0.5 + direction * (i / 17 - 0.5) * 0.96;
      const y = 0.08 + i * 0.012;
      fire(x, y, -direction * 0.125, -0.045, 16, bands[Math.floor((i * bands.length) / 18)], {
        shapes: ['square'],
        spread: 22,
        scalar: compact ? 0.56 : 0.72,
        ticks: 68,
      });
      if (i % 4 !== 1) return;
      fire(x, y, 0, -0.35, 14, palette, { spread: 8, ticks: 50, shapes: [ribbon] });
      schedule(
        () =>
          fire(x, y + 0.38, 0, 0.23, 62, palette, {
            spread: 360,
            startVelocity: Math.min(27, width * 0.032),
            decay: 0.9,
            ticks: 84,
          }),
        290
      );
    });
  }

  // Alternate low, wide fans with opposing side sweeps while the overhead passes cross.
  sequence(1300, 390, 30, (i) => {
    const x = 0.5 + 0.4 * Math.sin(i * 0.61);
    fire(x, 1, (0.5 - x) * 0.42, 0.32, 44, i % 3 ? colors : green, {
      shapes: ['square', strip],
      spread: 62,
      gravity: 1.22,
      ticks: 78,
    });
  });
  sequence(4750, 205, 39, (i) => {
    const wave = Math.sin(i * 0.38);
    for (const side of [-1, 1]) {
      const y = 0.48 + side * wave * 0.32;
      fire(side === 1 ? 0 : 1, y, side * 0.69, y - 0.39, 22, side === 1 ? violet : green, {
        spread: 10,
        shapes: ['square', strip],
        gravity: 0.62,
        ticks: 86,
      });
    }
  });

  // Tighten four rotating streams around the center, then reverse into a full-spectrum finish.
  sequence(12700, 175, 15, (i) => {
    for (let j = 0; j < 4; j++) {
      const a = i * 0.14 + (j * Math.PI) / 2;
      const radius = 0.5 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      const dx = radius * Math.cos(a);
      const dy = radius * Math.sin(a);
      fire(0.5 + dx, 0.5 + dy, -dx, dy + 0.07, 32, [warm, green, cool, violet][j], {
        spread: 14,
        gravity: 0.55,
        ticks: 78,
        shapes: ['square', strip],
      });
    }
  });
  sequence(15500, 190, 3, (i) => {
    fire(0.5, 0.5, 0, 0.4, 160, [[...cool, ...green], [...warm, ...violet], colors][i], {
      spread: 360,
      startVelocity: Math.min(width, height) * (0.055 - i * 0.012),
      gravity: 0.85,
      ticks: 145,
      scalar: compact ? 1 : 1.35,
    });
  });
}
