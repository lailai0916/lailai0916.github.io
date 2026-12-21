import type { PointerEvent, SetStateAction } from 'react';
import { usePointerDrag } from '../usePointerDrag';
import type { Point } from './model';

interface ImageGridProps {
  x: number;
  y: number;
  width: number;
  height: number;
  bordered: boolean;
  inputValues: number[];
  setPoints: (points: SetStateAction<Point[]>) => void;
  normalizing: boolean;
  editing: boolean;
  startEditing: () => void;
  highlightedTile: number | null;
}

export default function ImageGrid({
  x,
  y,
  width,
  height,
  bordered,
  inputValues,
  setPoints,
  normalizing,
  editing,
  startEditing,
  highlightedTile,
}: ImageGridProps) {
  function draw(event: PointerEvent<SVGRectElement>, dragging: boolean) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    // Preserve the original mouse sampling grid while retaining pen and touch precision.
    const mouse = event.pointerType === 'mouse';
    const clientX = mouse ? Math.floor(event.clientX) : event.clientX;
    const clientY = mouse ? Math.floor(event.clientY) : event.clientY;
    const x = ((clientX - rect.left) / rect.width) * 28;
    const y = ((clientY - rect.top) / rect.height) * 28;
    if (x < 0 || y < 0 || x > 28 || y > 28) return;
    setPoints((points) => {
      const next = [...points];
      const last = points[points.length - 1];
      if (dragging && last) {
        for (let d = 1; d <= 2; d++) {
          next.push({ x: last.x + (x - last.x) * (d / 3), y: last.y + (y - last.y) * (d / 3) });
        }
      }
      next.push({ x, y });
      return next;
    });
  }

  const { handlers } = usePointerDrag<SVGRectElement>(
    {
      start: (event) => draw(event, false),
      move: (event) => draw(event, true),
    },
    editing
  );

  return (
    <g
      style={{
        transform: `translate(${x}px, ${y}px) scale(${width / 400}, ${height / 400})`,
        transition: 'all 500ms ease-in-out',
      }}
    >
      <rect x={0} y={0} width={400} height={400} fill="var(--nn-bg-primary)" />

      <g>
        {inputValues.map((value, n) => (
          <rect
            key={n}
            x={(n % 28) * (400 / 28)}
            y={Math.floor(n / 28) * (400 / 28)}
            width={400 / 28}
            height={400 / 28}
            fill={`rgba(var(--nn-grid-white-rgb), ${value})`}
            stroke={highlightedTile === n ? 'var(--ifm-color-primary)' : 'none'}
            strokeWidth="2"
          />
        ))}
      </g>

      <g
        style={{
          opacity: normalizing ? 1 : 0,
          pointerEvents: 'none',
          transition: 'opacity 200ms ease-in-out',
        }}
      >
        <rect x={50} y={0} width={300} height={80} fill="var(--nn-bg-overlay)" />
        <text
          x={200}
          y={50}
          dominantBaseline="middle"
          textAnchor="middle"
          fill="var(--ifm-color-primary)"
          fontFamily="sans-serif"
          fontSize={36}
        >
          Pre-processing...
        </text>
      </g>

      <rect
        x={0}
        y={0}
        width={400}
        height={400}
        stroke={bordered ? 'var(--ifm-color-emphasis-300)' : 'none'}
        strokeWidth="1"
        rx="2"
        fill="var(--nn-transparent)"
        style={{ cursor: editing ? 'crosshair' : 'pointer' }}
        onClick={editing ? undefined : startEditing}
        {...handlers}
      />
    </g>
  );
}
