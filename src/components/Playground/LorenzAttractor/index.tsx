import { useRef, useEffect, useState, useCallback } from 'react';
import { useColorMode } from '@docusaurus/theme-common';
import { translate } from '@docusaurus/Translate';
import Slider from '@lailai0916/ui/Slider';
import Button from '@lailai0916/ui/Button';
import Card from '@lailai0916/ui/Card';
import { useAnimationActivity } from '@site/src/hooks/useAnimationActivity';
import { trackEvent } from '@site/src/utils/analytics';
import { createFrameLoop } from '../frameLoop';
import { usePointerDrag } from '../usePointerDrag';
import {
  DEFAULT_SIGMA,
  DEFAULT_RHO,
  DEFAULT_BETA,
  advance,
  createParticle,
  trailPoint,
  type Particle,
  type Vec3,
} from './simulation';
import styles from './styles.module.css';

const TWO_PI = 2 * Math.PI;
const BASE_SIZE = 500;

const STEPS_PER_SECOND = 300;
const MAX_FRAME_DELTA_SECONDS = 0.05;
const FADE_BANDS = 64;

// Camera.
const INITIAL_YAW = 0.6;
const INITIAL_PITCH = -0.35;
const AUTO_ROTATE_RADIANS_PER_SECOND = 0.108;
const PITCH_LIMIT = Math.PI / 2 - 0.1;

const RESET_LABEL = translate({
  id: 'components.playground.lorenz.reset',
  message: 'Reset',
});
const PAUSE_LABEL = translate({
  id: 'components.playground.lorenz.pause',
  message: 'Pause',
});
const PLAY_LABEL = translate({
  id: 'components.playground.lorenz.play',
  message: 'Resume',
});

const THEME_COLORS = {
  dark: {
    background: '#000000',
    grid: 'rgba(255, 255, 255, 0.08)',
    axis: 'rgba(255, 255, 255, 0.22)',
  },
  light: {
    background: '#ffffff',
    grid: 'rgba(0, 0, 0, 0.06)',
    axis: 'rgba(0, 0, 0, 0.18)',
  },
} as const;

interface SliderProps {
  parameter: 'sigma' | 'rho' | 'beta';
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  precision: number;
  onChange: (value: number) => void;
}

function ParamSlider({
  parameter,
  label,
  value,
  min,
  max,
  step,
  precision,
  onChange,
}: SliderProps) {
  const changeStart = useRef<number | null>(null);
  return (
    <Slider
      label={label}
      valueLabel={value.toFixed(precision)}
      labelVariant="math"
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={(next) => {
        if (next !== value && changeStart.current === null) changeStart.current = value;
        onChange(next);
      }}
      onCommit={(next) => {
        const previous = changeStart.current;
        changeStart.current = null;
        if (previous === null || previous === next) return;
        trackEvent('feature_use', {
          surface: 'playground',
          feature: 'lorenz_attractor',
          action: 'set_parameter',
          item_id: parameter,
          value: next,
        });
      }}
      aria-label={label}
    />
  );
}

export default function LorenzAttractor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const { reducedMotion, isActive } = useAnimationActivity(containerRef);
  const [paused, setPaused] = useState<boolean | null>(null);
  const isPaused = paused ?? reducedMotion !== false;
  const redrawRef = useRef<(() => void) | null>(null);
  const [canvasSize, setCanvasSize] = useState(BASE_SIZE);
  const [dpr, setDpr] = useState(1);
  const { colorMode } = useColorMode();
  const isDark = colorMode === 'dark';

  const [sigma, setSigma] = useState(DEFAULT_SIGMA);
  const [rho, setRho] = useState(DEFAULT_RHO);
  const [beta, setBeta] = useState(DEFAULT_BETA);

  const paramsRef = useRef({ sigma, rho, beta });
  useEffect(() => {
    paramsRef.current = { sigma, rho, beta };
  }, [sigma, rho, beta]);

  const stateRef = useRef({
    particle: createParticle(),
    yaw: INITIAL_YAW,
    pitch: INITIAL_PITCH,
    autoRotate: true,
  });

  useEffect(() => {
    if (!reducedMotion) return;
    setPaused(true);
    if (stateRef.current.particle.trail.length === 0) {
      // A still preview should show the attractor rather than an empty canvas.
      stateRef.current.particle = createParticle(true);
    }
    redrawRef.current?.();
  }, [reducedMotion]);

  const themeRef = useRef({
    primary: '',
    colors: THEME_COLORS.light as (typeof THEME_COLORS)[keyof typeof THEME_COLORS],
  });
  useEffect(() => {
    const root = document.documentElement;
    const updateTheme = () => {
      themeRef.current = {
        primary: getComputedStyle(root).getPropertyValue('--ifm-color-primary').trim(),
        colors: isDark ? THEME_COLORS.dark : THEME_COLORS.light,
      };
      redrawRef.current?.();
    };
    updateTheme();

    const observer = new MutationObserver(updateTheme);
    observer.observe(root, { attributes: true, attributeFilter: ['style'] });
    return () => observer.disconnect();
  }, [isDark]);

  const resetSimulation = useCallback(() => {
    stateRef.current.particle = createParticle(isPaused);
  }, [isPaused]);

  const handleReset = useCallback(() => {
    resetSimulation();
    stateRef.current.yaw = INITIAL_YAW;
    stateRef.current.pitch = INITIAL_PITCH;
    stateRef.current.autoRotate = true;
    setSigma(DEFAULT_SIGMA);
    setRho(DEFAULT_RHO);
    setBeta(DEFAULT_BETA);
    redrawRef.current?.();
  }, [resetSimulation]);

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

    if (!isActive) return;
    let stepRemainder = 0;
    const scale = canvasSize / 70;

    function projection(yaw: number, pitch: number) {
      const cy = Math.cos(yaw),
        sy = Math.sin(yaw);
      const cp = Math.cos(pitch),
        sp = Math.sin(pitch);
      return ({ x, y, z }: Vec3) => ({
        sx: canvasSize / 2 + (x * cy - y * sy) * scale,
        sy: canvasSize / 2 - ((x * sy + y * cy) * sp + (z - 25) * cp) * scale,
      });
    }

    type Project = ReturnType<typeof projection>;
    const drawAxes = (project: Project) => {
      const { colors } = themeRef.current;
      const len = 18;
      const axes: Array<{ from: Vec3; to: Vec3 }> = [
        { from: { x: -len, y: 0, z: 25 }, to: { x: len, y: 0, z: 25 } },
        { from: { x: 0, y: -len, z: 25 }, to: { x: 0, y: len, z: 25 } },
        { from: { x: 0, y: 0, z: 25 - len }, to: { x: 0, y: 0, z: 25 + len } },
      ];
      ctx.strokeStyle = colors.axis;
      ctx.lineWidth = 1;
      for (const a of axes) {
        const p1 = project(a.from);
        const p2 = project(a.to);
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();
      }
    };

    const drawTrail = (particle: Particle, color: string, project: Project) => {
      const trail = particle.trail;
      if (trail.length < 2) return;

      // Alpha bands smooth the fade without a stroke for every sample.
      const segmentCount = trail.length - 1;
      const bands = Math.min(FADE_BANDS, segmentCount);
      const baseAlpha = 0.18;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let b = 0; b < bands; b++) {
        const start = Math.floor((b * segmentCount) / bands);
        const end = Math.floor(((b + 1) * segmentCount) / bands);
        ctx.globalAlpha = baseAlpha + ((1 - baseAlpha) * (b + 1)) / bands;
        ctx.beginPath();
        const p0 = project(trailPoint(particle, start));
        ctx.moveTo(p0.sx, p0.sy);
        for (let i = start + 1; i <= end; i++) {
          const p = project(trailPoint(particle, i));
          ctx.lineTo(p.sx, p.sy);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      const head = project(particle.pos);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(head.sx, head.sy, 3, 0, TWO_PI);
      ctx.fill();
    };

    const paint = () => {
      const { primary, colors } = themeRef.current;
      ctx.fillStyle = colors.background;
      ctx.fillRect(0, 0, canvasSize, canvasSize);
      const { yaw, pitch, particle } = stateRef.current;
      const project = projection(yaw, pitch);
      drawAxes(project);
      drawTrail(particle, primary, project);
    };
    const loop = createFrameLoop((delta) => {
      const elapsed = isPaused ? 0 : Math.min(delta, MAX_FRAME_DELTA_SECONDS);
      stepRemainder += elapsed * STEPS_PER_SECOND;
      const steps = Math.floor(stepRemainder);
      stepRemainder -= steps;

      const state = stateRef.current;
      const { particle } = state;
      const { sigma: σ, rho: ρ, beta: β } = paramsRef.current;

      for (let s = 0; s < steps; s++) {
        advance(particle, σ, ρ, β);
      }

      if (state.autoRotate) {
        state.yaw += AUTO_ROTATE_RADIANS_PER_SECOND * elapsed;
      }

      paint();
      return !isPaused;
    });
    redrawRef.current = loop.request;
    loop.request();
    return () => {
      loop.cancel();
      redrawRef.current = null;
    };
  }, [canvasSize, dpr, isActive, isPaused]);

  const drag = useRef({ x: 0, y: 0 });
  const { handlers, abort } = usePointerDrag<HTMLCanvasElement>(
    {
      start(event) {
        drag.current = { x: event.clientX, y: event.clientY };
      },
      move(event) {
        const dx = event.clientX - drag.current.x;
        const dy = event.clientY - drag.current.y;
        if (Math.abs(dx) + Math.abs(dy) <= 1 && stateRef.current.autoRotate) return;
        const state = stateRef.current;
        state.autoRotate = false;
        state.yaw += dx * 0.008;
        state.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, state.pitch - dy * 0.008));
        drag.current = { x: event.clientX, y: event.clientY };
        redrawRef.current?.();
      },
    },
    isActive
  );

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
        <ParamSlider
          parameter="sigma"
          label="σ"
          value={sigma}
          min={1}
          max={20}
          step={0.1}
          precision={1}
          onChange={setSigma}
        />
        <ParamSlider
          parameter="rho"
          label="ρ"
          value={rho}
          min={1}
          max={50}
          step={0.1}
          precision={1}
          onChange={setRho}
        />
        <ParamSlider
          parameter="beta"
          label="β"
          value={beta}
          min={0.5}
          max={5}
          step={0.05}
          precision={2}
          onChange={setBeta}
        />
        <div className={styles.actions}>
          <Button
            variant="secondary"
            onClick={() => {
              trackEvent('feature_use', {
                surface: 'playground',
                feature: 'lorenz_attractor',
                action: 'reset',
              });
              abort();
              handleReset();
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
                feature: 'lorenz_attractor',
                action: isPaused ? 'resume' : 'pause',
              });
              setPaused(!isPaused);
            }}
            aria-label={isPaused ? PLAY_LABEL : PAUSE_LABEL}
          >
            {isPaused ? PLAY_LABEL : PAUSE_LABEL}
          </Button>
        </div>
      </div>
    </div>
  );
}
