import { useEffect, useMemo, useRef, useState, type SetStateAction } from 'react';
import {
  applyNormalizationTransformation,
  collectNormalizationData,
  getInputNeuronValues,
  type Point,
} from './model';

type Phase = 'drawing' | 'normalizing' | 'waiting' | 'revealed';

export function useDrawing(sample: Point[], reducedMotion: boolean) {
  const [points, setPoints] = useState(sample);
  const [isNormalized, setNormalized] = useState(true);
  const [phase, setPhase] = useState<Phase>('drawing');
  const inputValues = useMemo(() => getInputNeuronValues(points), [points]);
  const frame = useRef(0);
  const timer = useRef(0);
  const motion = useRef(reducedMotion);
  motion.current = reducedMotion;

  function cancel() {
    cancelAnimationFrame(frame.current);
    clearTimeout(timer.current);
  }
  useEffect(() => cancel, []);

  function edit(next: SetStateAction<Point[]>, normalized = false) {
    cancel();
    setPoints(next);
    setNormalized(normalized);
    setPhase('drawing');
  }

  function run(action: 'preprocess' | 'check') {
    cancel();
    function finish() {
      if (action === 'preprocess') setPhase('drawing');
      else if (motion.current) setPhase('revealed');
      else {
        setPhase('waiting');
        timer.current = window.setTimeout(() => setPhase('revealed'), isNormalized ? 1 : 200);
      }
    }
    if (isNormalized) return finish();
    setPhase('normalizing');
    setNormalized(true);
    const data = collectNormalizationData(inputValues, points);
    const start = performance.now();
    function tick() {
      const t = motion.current ? 1 : Math.min(1, (performance.now() - start) / 1000);
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      setPoints(applyNormalizationTransformation(points, data, eased));
      if (t < 1) frame.current = requestAnimationFrame(tick);
      else finish();
    }
    tick();
  }

  return { inputValues, isNormalized, phase, edit, run, reset: () => edit(sample, true) };
}
