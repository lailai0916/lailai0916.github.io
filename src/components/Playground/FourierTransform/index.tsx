import {
  useRef,
  useEffect,
  useState,
  useCallback,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useColorMode } from '@docusaurus/theme-common';
import { translate } from '@docusaurus/Translate';
import Button from '@lailai0916/ui/Button';
import Card from '@lailai0916/ui/Card';
import { useAnimationActivity } from '@site/src/hooks/useAnimationActivity';
import { trackEvent } from '@site/src/utils/analytics';
import { dft, type Point, type FourierCoefficient } from './fourier';
import { createFrameLoop } from '../frameLoop';
import { usePointerDrag } from '../usePointerDrag';
import styles from './styles.module.css';

const RESET_LABEL = translate({
  id: 'components.playground.fourierTransform.reset',
  message: 'Reset',
});
const CLEAR_LABEL = translate({
  id: 'components.playground.fourierTransform.clear',
  message: 'Clear',
});
const PAUSE_LABEL = translate({
  id: 'components.playground.fourierTransform.pause',
  message: 'Pause',
});
const PLAY_LABEL = translate({
  id: 'components.playground.fourierTransform.play',
  message: 'Resume',
});

const TWO_PI = 2 * Math.PI;
const STATE = { DRAWING: 1, PLAYING: 2 } as const;
const BASE_SIZE = 500;
const DEFAULT_SAMPLE_COUNT = 360;
const SAMPLE_SPACING = 1.5;
const MIN_SAMPLE_COUNT = 90;
const POINTS_PER_SECOND = 90;
const MAX_PHASE_DURATION_SECONDS = 20;
const MAX_VISIBLE_EPICYCLES = 720;

function getPrimaryColor(): string {
  const style = getComputedStyle(document.documentElement);
  return style.getPropertyValue('--ifm-color-primary').trim();
}

const THEME_COLORS = {
  dark: {
    background: '#000000',
    circleStroke: 'rgba(255, 255, 255, 0.2)',
    lineStroke: 'rgba(255, 255, 255, 0.5)',
    centerPoint: 'rgba(255, 255, 255, 0.3)',
  },
  light: {
    background: '#ffffff',
    circleStroke: 'rgba(0, 0, 0, 0.15)',
    lineStroke: 'rgba(0, 0, 0, 0.3)',
    centerPoint: 'rgba(0, 0, 0, 0.2)',
  },
} as const;

function centerPoints(points: Point[]): Point[] {
  if (points.length === 0) return points;
  let cx = 0;
  let cy = 0;
  for (const p of points) {
    cx += p.x;
    cy += p.y;
  }
  cx /= points.length;
  cy /= points.length;
  return points.map((p) => ({ x: p.x - cx, y: p.y - cy }));
}

function resamplePoints(points: Point[], scale: number): Point[] {
  const distances = [0];
  for (let i = 1; i < points.length; i++) {
    distances.push(
      distances[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
    );
  }

  const total = distances[distances.length - 1];
  const count = Math.max(MIN_SAMPLE_COUNT, Math.ceil((total * scale) / SAMPLE_SPACING) + 1);
  if (total === 0) return Array.from({ length: count }, () => ({ ...points[0] }));

  const sampled: Point[] = [];
  let segment = 1;
  for (let i = 0; i < count; i++) {
    const target = (i * total) / (count - 1);
    while (segment < points.length - 1 && distances[segment] < target) segment++;
    const start = points[segment - 1];
    const end = points[segment];
    const span = distances[segment] - distances[segment - 1];
    const fraction = span === 0 ? 0 : (target - distances[segment - 1]) / span;
    sampled.push({
      x: start.x + (end.x - start.x) * fraction,
      y: start.y + (end.y - start.y) * fraction,
    });
  }
  return sampled;
}

export default function FourierTransform() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const { reducedMotion, isActive } = useAnimationActivity(containerRef);
  const redrawRef = useRef<(() => void) | null>(null);
  const [canvasSize, setCanvasSize] = useState(BASE_SIZE);
  const [dpr, setDpr] = useState(1);
  const [paused, setIsPaused] = useState<boolean | null>(null);
  const isPaused = paused ?? reducedMotion !== false;
  const [isDrawing, setIsDrawing] = useState(false);
  const { colorMode } = useColorMode();
  const isDark = colorMode === 'dark';

  const stateRef = useRef({
    currentState: STATE.PLAYING as (typeof STATE)[keyof typeof STATE],
    drawing: [] as Point[],
    fourierX: [] as FourierCoefficient[],
    ghostPath: null as Path2D | null,
    phaseElapsed: 0,
    phaseDuration: DEFAULT_SAMPLE_COUNT / POINTS_PER_SECOND,
    phase: 'draw' as 'draw' | 'erase',
  });
  const previousDrawingRef = useRef<{
    currentState: (typeof STATE)[keyof typeof STATE];
    drawing: Point[];
    wasPaused: boolean;
  } | null>(null);

  useEffect(() => {
    if (reducedMotion) setIsPaused(true);
  }, [reducedMotion]);

  const cancelDrawing = useCallback(() => {
    const state = stateRef.current;
    const previous = previousDrawingRef.current;
    previousDrawingRef.current = null;
    if (previous) {
      state.drawing = previous.drawing;
      state.currentState = previous.currentState;
      setIsPaused(previous.wasPaused);
      setIsDrawing(previous.currentState === STATE.DRAWING);
    }
    redrawRef.current?.();
  }, []);

  const play = useCallback((points: Point[]) => {
    previousDrawingRef.current = null;
    const state = stateRef.current;
    state.drawing = points;
    state.fourierX = dft(state.drawing);
    const ghostPath = new Path2D();
    if (state.drawing.length > 1) {
      ghostPath.moveTo(state.drawing[0].x, state.drawing[0].y);
      for (let i = 1; i < state.drawing.length; i++) {
        ghostPath.lineTo(state.drawing[i].x, state.drawing[i].y);
      }
      ghostPath.closePath();
    }
    state.ghostPath = ghostPath;
    state.phaseDuration = Math.min(
      state.drawing.length / POINTS_PER_SECOND,
      MAX_PHASE_DURATION_SECONDS
    );
    state.currentState = STATE.PLAYING;
    state.phaseElapsed = 0;
    state.phase = 'draw';
    setIsPaused(null);
    setIsDrawing(false);
    redrawRef.current?.();
  }, []);

  const initDefault = useCallback(() => {
    // Cherng's mathematical heart has a rich spectrum of distinct epicycles.
    const scale = BASE_SIZE * 0.022;
    const pts: Point[] = [];
    for (let i = 0; i < DEFAULT_SAMPLE_COUNT; i++) {
      const t = (i / DEFAULT_SAMPLE_COUNT) * TWO_PI;
      pts.push({
        x: 16 * Math.sin(t) ** 3 * scale,
        y:
          -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * scale,
      });
    }
    play(centerPoints(pts));
  }, [play]);

  useEffect(() => {
    initDefault();
  }, [initDefault]);

  const handleClear = () => {
    const state = stateRef.current;
    previousDrawingRef.current = null;
    state.currentState = STATE.DRAWING;

    state.drawing = [];
    state.fourierX = [];
    state.ghostPath = null;
    state.phaseElapsed = 0;
    state.phase = 'draw';
    setIsPaused(null);
    setIsDrawing(true);
    redrawRef.current?.();
  };

  // Resolve devicePixelRatio after mount to avoid SSR hydration mismatch.
  useEffect(() => {
    setDpr(window.devicePixelRatio || 1);
  }, []);

  useEffect(() => {
    const updateSize = () => {
      const surface = canvasRef.current?.parentElement;
      if (!surface) return;
      const containerWidth = surface.clientWidth;
      const newSize = Math.min(containerWidth, BASE_SIZE);
      setCanvasSize((prev) => (Math.abs(newSize - prev) > 1 ? newSize : prev));
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!isActive || !canvasSize) return;
    const primary = getPrimaryColor();
    const colors = isDark ? THEME_COLORS.dark : THEME_COLORS.light;
    const state = stateRef.current;
    // Keep strokes and coefficients in the same space across viewport changes.
    const scale = canvasSize / BASE_SIZE;
    const drawEpicycles = (time: number) => {
      let x = 0;
      let y = 0;
      const circles = new Path2D();
      const lines = new Path2D();

      for (let i = 0; i < Math.min(state.fourierX.length, MAX_VISIBLE_EPICYCLES); i++) {
        const prevx = x;
        const prevy = y;
        const { freq, amp, phase } = state.fourierX[i];
        const angle = freq * time + phase;

        x += amp * Math.cos(angle);
        y += amp * Math.sin(angle);

        if (amp * scale > 2 || i < 15) {
          circles.moveTo(prevx + amp, prevy);
          circles.arc(prevx, prevy, amp, 0, TWO_PI);
        }

        lines.moveTo(prevx, prevy);
        lines.lineTo(x, y);
      }

      if (state.fourierX.length > MAX_VISIBLE_EPICYCLES) {
        const sample = (time / TWO_PI) * state.drawing.length;
        const index = Math.floor(sample) % state.drawing.length;
        const fraction = sample - Math.floor(sample);
        const start = state.drawing[index];
        const end = state.drawing[(index + 1) % state.drawing.length];
        const targetX = start.x + (end.x - start.x) * fraction;
        const targetY = start.y + (end.y - start.y) * fraction;
        lines.moveTo(x, y);
        lines.lineTo(targetX, targetY);
        x = targetX;
        y = targetY;
      }

      ctx.lineWidth = 1 / scale;
      ctx.strokeStyle = colors.circleStroke;
      ctx.stroke(circles);
      ctx.strokeStyle = colors.lineStroke;
      ctx.stroke(lines);
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(x, y, 3 / scale, 0, TWO_PI);
      ctx.fill();
    };

    const drawPath = (points: Point[], start: number, end: number, alpha = 1) => {
      if (end - start < 2) return;
      ctx.strokeStyle = primary;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2 / scale;
      ctx.beginPath();
      ctx.moveTo(points[start].x, points[start].y);
      for (let i = start + 1; i < end; i++) ctx.lineTo(points[i].x, points[i].y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    };

    const loop = createFrameLoop((elapsed) => {
      const playing = state.currentState === STATE.PLAYING && !isPaused;
      if (playing) {
        const totalElapsed = state.phaseElapsed + elapsed;
        const phasesPassed = Math.floor(totalElapsed / state.phaseDuration);
        state.phaseElapsed = totalElapsed % state.phaseDuration;
        if (phasesPassed % 2 === 1) state.phase = state.phase === 'draw' ? 'erase' : 'draw';
      }

      ctx.fillStyle = colors.background;
      ctx.fillRect(0, 0, canvasSize, canvasSize);

      ctx.save();
      ctx.translate(canvasSize / 2, canvasSize / 2);

      ctx.fillStyle = colors.centerPoint;
      ctx.beginPath();
      ctx.arc(0, 0, 2, 0, TWO_PI);
      ctx.fill();

      ctx.scale(scale, scale);
      if (state.currentState === STATE.DRAWING) {
        drawPath(state.drawing, 0, state.drawing.length, 0.8);
      } else if (state.currentState === STATE.PLAYING && state.fourierX.length > 0) {
        if (state.ghostPath) {
          ctx.strokeStyle = primary;
          ctx.globalAlpha = 0.2;
          ctx.lineWidth = 1 / scale;
          ctx.stroke(state.ghostPath);
          ctx.globalAlpha = 1;
        }

        const progress = state.phaseElapsed / state.phaseDuration;
        drawEpicycles(TWO_PI * progress);
        const count = state.drawing.length;
        if (state.phase === 'draw') drawPath(state.drawing, 0, Math.ceil(progress * count));
        else drawPath(state.drawing, Math.floor(progress * count), count);
      }
      ctx.restore();
      return playing;
    });
    redrawRef.current = loop.request;
    loop.request();
    return () => {
      loop.cancel();
      redrawRef.current = null;
    };
  }, [canvasSize, dpr, isDark, isPaused, isActive]);

  const getCanvasCoords = (clientX: number, clientY: number): Point | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((clientX - rect.left) / rect.width - 0.5) * BASE_SIZE,
      y: ((clientY - rect.top) / rect.height - 0.5) * BASE_SIZE,
    };
  };

  const handleStart = (e: ReactPointerEvent) => {
    const point = getCanvasCoords(e.clientX, e.clientY);
    if (!point) return;
    const state = stateRef.current;
    previousDrawingRef.current = {
      currentState: state.currentState,
      drawing: state.drawing,
      wasPaused: isPaused,
    };
    state.currentState = STATE.DRAWING;
    state.drawing = [point];
    redrawRef.current?.();
    setIsDrawing(true);
  };

  const handleMove = (e: ReactPointerEvent) => {
    const state = stateRef.current;
    if (state.currentState !== STATE.DRAWING) return;

    // Use coalesced events for finer-grained samples on high-frequency input
    // devices (Apple Pencil, drawing tablet). Falls back to the dispatched
    // event itself when no extra samples are available.
    const native = e.nativeEvent;
    const coalesced =
      typeof native.getCoalescedEvents === 'function' ? native.getCoalescedEvents() : [];
    const samples: { clientX: number; clientY: number }[] =
      coalesced.length > 0 ? coalesced : [native];

    for (const sample of samples) {
      const point = getCanvasCoords(sample.clientX, sample.clientY);
      if (!point) continue;
      const lastPoint = state.drawing[state.drawing.length - 1];
      if (
        !lastPoint ||
        Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y) >= BASE_SIZE / canvasSize
      ) {
        state.drawing.push(point);
      }
    }
    redrawRef.current?.();
  };

  const { handlers, abort } = usePointerDrag<HTMLCanvasElement>(
    {
      start: handleStart,
      move: handleMove,
      end: () => {
        const { drawing } = stateRef.current;
        if (drawing.length >= 10) play(resamplePoints(drawing, canvasSize / BASE_SIZE));
        else cancelDrawing();
      },
      cancel: cancelDrawing,
    },
    isActive
  );
  useEffect(() => {
    if (!isDrawing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && previousDrawingRef.current) {
        event.preventDefault();
        abort();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [abort, isDrawing]);

  return (
    <div ref={containerRef} className={styles.container}>
      <Card padding="0" className={styles.cardSurface}>
        <canvas
          ref={canvasRef}
          width={canvasSize * dpr}
          height={canvasSize * dpr}
          style={{ width: canvasSize, height: canvasSize }}
          className={styles.canvas}
          {...handlers}
        />
      </Card>
      <div className={styles.controls}>
        <Button
          variant="secondary"
          onClick={() => {
            trackEvent('feature_use', {
              surface: 'playground',
              feature: 'fourier_transform',
              action: 'reset',
            });
            abort();
            initDefault();
          }}
          aria-label={RESET_LABEL}
        >
          {RESET_LABEL}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            trackEvent('feature_use', {
              surface: 'playground',
              feature: 'fourier_transform',
              action: 'clear',
            });
            abort();
            handleClear();
          }}
          aria-label={CLEAR_LABEL}
        >
          {CLEAR_LABEL}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            trackEvent('feature_use', {
              surface: 'playground',
              feature: 'fourier_transform',
              action: isPaused ? 'resume' : 'pause',
            });
            setIsPaused(!isPaused);
          }}
          disabled={isDrawing}
          aria-label={isPaused ? PLAY_LABEL : PAUSE_LABEL}
        >
          {isPaused ? PLAY_LABEL : PAUSE_LABEL}
        </Button>
      </div>
    </div>
  );
}
