import {
  Fragment,
  memo,
  useState,
  useMemo,
  useRef,
  type ReactNode,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { translate } from '@docusaurus/Translate';
import { predict, type Model } from './model';
import styles from './styles.module.css';

export type SelectedNeuron = { layerIndex: number; neuronId: number } | null;

// null entries mark the ellipsis gaps between visible neurons
const visibleNeurons: (number | null)[][] = [
  [0, 1, 2, 3, 4, 5, null, null, 778, 779, 780, 781, 782, 783],
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
];

export const CANVAS_SIZE = 500;
const CANVAS_CENTER = CANVAS_SIZE / 2;

function getNeuronPosition(layerIndex: number, visibleNeuronIndex: number) {
  const count = visibleNeurons[layerIndex].length;
  return {
    x: 175 + 90 * layerIndex,
    y: CANVAS_CENTER + 25 * (visibleNeuronIndex - (count - 1) / 2),
  };
}

interface DiagramProps {
  model: Model;
  input: number[] | null;
  selectedNeuron: SelectedNeuron;
  setSelectedNeuron: (n: SelectedNeuron) => void;
  animating: boolean;
  instant: boolean;
}

export default memo(function NetworkDiagram({
  model,
  input,
  selectedNeuron,
  setSelectedNeuron,
  animating,
  instant,
}: DiagramProps) {
  const neurons = useMemo(() => (input ? predict(model, input) : [[], [], [], []]), [model, input]);
  const pos =
    selectedNeuron?.layerIndex === 1 ? getNeuronPosition(1, selectedNeuron.neuronId) : null;
  return (
    <>
      <NeuronConnections
        weights={model.weights}
        selectedNeuron={selectedNeuron}
        animating={animating}
        instant={instant}
      />
      <VerticalEllipsis cx={175} cy={CANVAS_CENTER} />
      <Neurons
        neurons={neurons}
        selectedNeuron={selectedNeuron}
        setSelectedNeuron={setSelectedNeuron}
        animating={animating}
        instant={instant}
        interactive={input !== null}
      />
      <OutputDigitLabels />
      <WinningOutputNeuronBox neurons={neurons} animating={animating} instant={instant} />

      {input && pos && selectedNeuron && (
        <WeightGrid
          x={pos.x + 14}
          y={-30 + (pos.y - CANVAS_CENTER) * 0.85 + CANVAS_CENTER}
          width={65}
          height={65}
          weights={model.weights[0][selectedNeuron.neuronId]}
          inputNeurons={input}
        />
      )}
    </>
  );
});

function NeuronConnections({
  weights,
  selectedNeuron,
  animating,
  instant,
}: {
  weights: Model['weights'];
  selectedNeuron: SelectedNeuron;
  animating: boolean;
  instant: boolean;
}) {
  const connections: ReactNode[] = [];

  for (let layerIndex = 1; layerIndex < visibleNeurons.length; layerIndex++) {
    const layer = visibleNeurons[layerIndex];
    const prevLayerIndex = layerIndex - 1;
    const prevLayer = visibleNeurons[prevLayerIndex];

    layer.forEach((neuronId, neuronIndex) => {
      if (neuronId === null) return;

      prevLayer.forEach((prevNeuronId, prevNeuronIndex) => {
        if (prevNeuronId === null) return;

        const weight = weights[prevLayerIndex][neuronId][prevNeuronId];
        const layerIsHighlighted = selectedNeuron?.layerIndex === layerIndex;
        const neuronIsHighlighted = layerIsHighlighted && selectedNeuron?.neuronId === neuronId;

        const maxAlpha = neuronIsHighlighted ? 1.0 : layerIsHighlighted ? 0.1 : 0.3;
        const alpha = maxAlpha * Math.abs(weight * 0.6);
        const color =
          weight < 0
            ? `rgba(var(--nn-connection-negative-rgb), ${alpha})`
            : `rgba(var(--nn-connection-positive-rgb), ${alpha})`;
        const lineWidth = neuronIsHighlighted ? 3 : 1;

        const prevPos = getNeuronPosition(prevLayerIndex, prevNeuronIndex);
        const nextPos = getNeuronPosition(layerIndex, neuronIndex);
        const lineLength = Math.hypot(prevPos.x - nextPos.x, prevPos.y - nextPos.y);
        const canAnimate = (prevNeuronId * layer.length + neuronId) % 7 === 2;

        const lineProps = {
          x1: prevPos.x,
          x2: nextPos.x,
          y1: prevPos.y,
          y2: nextPos.y,
          strokeWidth: lineWidth,
        };

        connections.push(
          <line
            key={`${prevLayerIndex}-${prevNeuronId}-${layerIndex}-${neuronId}`}
            {...lineProps}
            stroke={color}
          />
        );

        if (canAnimate && !instant) {
          connections.push(
            <line
              key={`${prevLayerIndex}-${prevNeuronId}-${layerIndex}-${neuronId}-anim`}
              {...lineProps}
              stroke="var(--nn-connection-animation)"
              strokeDasharray={`${lineLength} ${lineLength}`}
              strokeDashoffset={(animating ? -1 : 1) * lineLength}
              // Deterministic stagger — Math.random() here breaks SSR hydration.
              style={{
                transition: animating
                  ? `stroke-dashoffset 1200ms ease-in-out ${1200 * (layerIndex - 1) + 500 + ((prevNeuronId * 7 + neuronId * 13) % 11) * 10}ms`
                  : 'none',
              }}
            />
          );
        }
      });
    });
  }

  return <g>{connections}</g>;
}

function Neurons({
  neurons,
  selectedNeuron,
  setSelectedNeuron,
  animating,
  instant,
  interactive,
}: {
  neurons: number[][];
  selectedNeuron: SelectedNeuron;
  setSelectedNeuron: (n: SelectedNeuron) => void;
  animating: boolean;
  instant: boolean;
  interactive: boolean;
}) {
  const [focused, setFocused] = useState({ layerIndex: 0, neuronId: 0 });
  const nodeRefs = useRef(new Map<string, SVGGElement>());

  const moveFocus = (
    event: ReactKeyboardEvent<SVGGElement>,
    layerIndex: number,
    neuronId: number
  ) => {
    const layer = visibleNeurons[layerIndex];
    const row = layer.indexOf(neuronId);
    let nextLayer = layerIndex;
    let nextId = neuronId;
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const ids = layer.filter((id): id is number => id !== null);
      const index = ids.indexOf(neuronId);
      nextId = ids[(index + (event.key === 'ArrowDown' ? 1 : -1) + ids.length) % ids.length];
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      nextLayer = Math.max(
        0,
        Math.min(visibleNeurons.length - 1, layerIndex + (event.key === 'ArrowRight' ? 1 : -1))
      );
      const next = visibleNeurons[nextLayer];
      const position = getNeuronPosition(layerIndex, row);
      let closestDistance = Infinity;
      next.forEach((id, index) => {
        if (id === null) return;
        const distance = Math.abs(getNeuronPosition(nextLayer, index).y - position.y);
        if (distance < closestDistance) {
          closestDistance = distance;
          nextId = id;
        }
      });
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) {
        const selected =
          selectedNeuron?.layerIndex === layerIndex && selectedNeuron.neuronId === neuronId;
        setSelectedNeuron(selected ? null : { layerIndex, neuronId });
      }
      return;
    } else {
      return;
    }
    event.preventDefault();
    nodeRefs.current.get(`${nextLayer}-${nextId}`)?.focus();
  };

  return (
    <g>
      {visibleNeurons.map((layer, layerIndex) =>
        layer.map((neuronId, neuronIndex) => {
          if (neuronId === null) return null;

          const neuronValue = neurons[layerIndex][neuronId];
          const grayCalc = `calc(var(--nn-neuron-gray-base) + var(--nn-neuron-gray-multiplier) * ${neuronValue})`;
          const fill = `rgb(${grayCalc}, ${grayCalc}, ${grayCalc})`;
          const pos = getNeuronPosition(layerIndex, neuronIndex);
          const isSelected =
            selectedNeuron?.layerIndex === layerIndex && selectedNeuron?.neuronId === neuronId;

          return (
            <g
              key={`${layerIndex}-${neuronId}`}
              ref={(node) => {
                const key = `${layerIndex}-${neuronId}`;
                if (node) nodeRefs.current.set(key, node);
                else nodeRefs.current.delete(key);
              }}
              className={styles.neuron}
              role="button"
              tabIndex={
                interactive && focused.layerIndex === layerIndex && focused.neuronId === neuronId
                  ? 0
                  : -1
              }
              aria-hidden={!interactive || undefined}
              aria-pressed={isSelected}
              aria-label={translate(
                {
                  id: 'components.playground.neuralNetwork.neuron.ariaLabel',
                  message: 'Layer {layer}, neuron {neuron}',
                },
                { layer: layerIndex + 1, neuron: neuronId + 1 }
              )}
              onFocus={() => setFocused({ layerIndex, neuronId })}
              onKeyDown={(event) => moveFocus(event, layerIndex, neuronId)}
              onClick={() => setSelectedNeuron(isSelected ? null : { layerIndex, neuronId })}
            >
              <circle cx={pos.x} cy={pos.y} r={12} className={styles.neuronFocus} />
              <circle
                cx={pos.x}
                cy={pos.y}
                r={8}
                stroke={isSelected ? 'var(--ifm-color-primary)' : 'var(--nn-neuron-border-default)'}
                strokeWidth={isSelected ? 2 : 1}
                style={{
                  fill: animating || instant ? fill : 'var(--nn-neuron-fill-default)',
                  transition:
                    animating && !instant
                      ? `fill 600ms ease-in-out ${1200 * layerIndex + 100}ms`
                      : 'none',
                  cursor: 'pointer',
                }}
              />
            </g>
          );
        })
      )}
    </g>
  );
}

function WinningOutputNeuronBox({
  neurons,
  animating,
  instant,
}: {
  neurons: number[][];
  animating: boolean;
  instant: boolean;
}) {
  const outputLayer = neurons[3];
  const winningNeuron = outputLayer.indexOf(Math.max(...outputLayer));
  const pos = getNeuronPosition(3, winningNeuron);
  const w = 44;
  const h = 24;
  const perimeter = 2 * (w + h);
  return (
    <rect
      x={pos.x - 13}
      y={pos.y - 12}
      width={w}
      height={h}
      stroke="var(--ifm-color-primary)"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      strokeDasharray={`${perimeter} ${perimeter}`}
      strokeDashoffset={(animating || instant ? 0 : 1) * perimeter}
      style={{
        transition: animating
          ? `stroke-dashoffset 800ms ease-in-out ${instant ? '0ms' : '4500ms'}`
          : 'none',
      }}
    />
  );
}

function OutputDigitLabels() {
  const lastLayerIndex = visibleNeurons.length - 1;
  return (
    <g>
      {visibleNeurons[lastLayerIndex].map((neuronId, neuronIndex) => {
        const pos = getNeuronPosition(lastLayerIndex, neuronIndex);
        return (
          <text
            key={neuronId}
            x={pos.x + 22}
            y={pos.y + 1}
            style={{ fill: 'var(--nn-text-primary)' }}
            fontSize={16}
            dominantBaseline="middle"
            textAnchor="middle"
          >
            {neuronId}
          </text>
        );
      })}
    </g>
  );
}

const VerticalEllipsis = memo(function VerticalEllipsis({
  cx = 0,
  cy = 0,
}: {
  cx?: number;
  cy?: number;
}) {
  return (
    <g>
      <circle cx={cx} cy={cy - 10} r={2.5} fill="var(--nn-grid-white)" />
      <circle cx={cx} cy={cy} r={2.5} fill="var(--nn-grid-white)" />
      <circle cx={cx} cy={cy + 10} r={2.5} fill="var(--nn-grid-white)" />
    </g>
  );
});

function WeightGrid({
  x,
  y,
  width,
  height,
  weights: w,
  inputNeurons,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  weights: number[];
  inputNeurons: number[];
}) {
  const maxWeight = Math.max(...w.map(Math.abs));

  return (
    <g transform={`translate(${x} ${y}) scale(${width / 28} ${height / 28})`}>
      {[{ ox: -1 }, { ox: 31 }].map(({ ox }) => (
        <rect
          key={ox}
          x={ox}
          y="-1"
          width="30"
          height="30"
          fill="var(--nn-grid-fill)"
          stroke="var(--ifm-color-primary)"
          strokeWidth="0.5"
        />
      ))}
      {w.map((weight, n) => {
        const wx = n % 28;
        const wy = Math.floor(n / 28);
        const alpha = (Math.abs(weight) / maxWeight) ** 0.3;
        const colorVar =
          weight < 0 ? 'var(--nn-connection-negative-rgb)' : 'var(--nn-connection-positive-rgb)';
        return (
          <Fragment key={n}>
            <rect x={wx} y={wy} width="1" height="1" fill={`rgba(${colorVar}, ${alpha})`} />
            <rect
              x={32 + wx}
              y={wy}
              width="1"
              height="1"
              fill={`rgba(${colorVar}, ${alpha * inputNeurons[n]})`}
            />
          </Fragment>
        );
      })}
    </g>
  );
}
