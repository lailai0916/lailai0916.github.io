import {
  useCallback,
  useEffect,
  useState,
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
} from 'react';
import type { Point } from './model';

interface ImageGridProps {
  x: number;
  y: number;
  width: number;
  height: number;
  bordered: boolean;
  points: Point[];
  inputValues: number[];
  setPoints: (points: Point[]) => void;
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
  points,
  inputValues,
  setPoints,
  normalizing,
  editing,
  startEditing,
  highlightedTile,
}: ImageGridProps) {
  const [dragging, setDragging] = useState(false);

  const fillAtPoint = useCallback(
    (px: number, py: number, drag: boolean) => {
      const interpolated: Point[] = [];
      if (drag && points.length > 0) {
        const last = points[points.length - 1];
        for (let d = 1; d <= 2; d++) {
          interpolated.push({
            x: last.x + (px - last.x) * (d / 3),
            y: last.y + (py - last.y) * (d / 3),
          });
        }
      }
      setPoints([...points, ...interpolated, { x: px, y: py }]);
    },
    [points, setPoints]
  );

  const fillAtClientPixel = useCallback(
    (screenX: number, screenY: number, target: EventTarget, drag: boolean) => {
      const rect = (target as Element).getBoundingClientRect();
      fillAtPoint(
        ((screenX - rect.left) / (rect.right - rect.left)) * 28,
        ((screenY - rect.top) / (rect.bottom - rect.top)) * 28,
        drag
      );
    },
    [fillAtPoint]
  );

  const fillAtEvent = useCallback(
    (event: ReactMouseEvent | ReactTouchEvent, drag = false) => {
      if ('touches' in event) {
        Array.from(event.touches).forEach((touch) =>
          fillAtClientPixel(touch.clientX, touch.clientY, event.target, drag)
        );
      } else {
        fillAtClientPixel(event.clientX, event.clientY, event.target, drag);
      }
    },
    [fillAtClientPixel]
  );

  const onMouseUp = useCallback(() => setDragging(false), []);

  const onMouseDown = useCallback(
    (event: ReactMouseEvent | ReactTouchEvent) => {
      if (editing) {
        setDragging(true);
        fillAtEvent(event);
        event.preventDefault();
      }
    },
    [editing, fillAtEvent]
  );

  const onMouseMove = useCallback(
    (event: ReactMouseEvent | ReactTouchEvent) => {
      if (dragging && editing) {
        fillAtEvent(event, true);
        event.preventDefault();
      }
    },
    [dragging, editing, fillAtEvent]
  );

  const onClick = useCallback(() => {
    if (!editing) startEditing();
  }, [editing, startEditing]);

  useEffect(() => {
    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('touchend', onMouseUp);
    return () => {
      document.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('touchend', onMouseUp);
    };
  }, [onMouseUp]);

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
        onClick={onClick}
        onMouseDown={onMouseDown}
        onTouchStart={onMouseDown}
        onMouseMove={onMouseMove}
        onTouchMove={onMouseMove}
      />
    </g>
  );
}
