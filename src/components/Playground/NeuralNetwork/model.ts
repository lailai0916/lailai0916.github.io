export type Point = { x: number; y: number };
export type Model = {
  weights: number[][][];
  biases: number[][];
  threeImage: Point[];
};

const sizes = [784, 16, 16, 10];

function isVector(value: unknown, length: number): value is number[] {
  return Array.isArray(value) && value.length === length && value.every(Number.isFinite);
}

export function isModel(value: unknown): value is Model {
  if (!value || typeof value !== 'object') return false;
  const { weights, biases, threeImage } = value as Partial<Model>;
  return (
    Array.isArray(weights) &&
    Array.isArray(biases) &&
    weights.length === sizes.length - 1 &&
    biases.length === weights.length &&
    weights.every(
      (rows, i) =>
        Array.isArray(rows) &&
        rows.length === sizes[i + 1] &&
        rows.every((row) => isVector(row, sizes[i])) &&
        isVector(biases[i], sizes[i + 1])
    ) &&
    Array.isArray(threeImage) &&
    threeImage.length > 0 &&
    threeImage.every((p) => Number.isFinite(p?.x) && Number.isFinite(p?.y))
  );
}

export function predict({ weights, biases }: Model, input: number[]): number[][] {
  const layers = [input];
  weights.forEach((matrix, i) => {
    const prev = layers[i];
    layers.push(
      matrix.map((row, j) => {
        let sum = 0;
        for (let k = 0; k < row.length; k++) sum += row[k] * prev[k];
        return 1 / (1 + Math.exp(-(sum + biases[i][j])));
      })
    );
  });
  return layers;
}

export function getInputNeuronValues(points: Point[]): number[] {
  const values = new Array<number>(28 * 28).fill(0);
  // The brush contributes nothing at distances of two cells or more.
  for (const { x, y } of points) {
    const right = Math.min(27, Math.floor(x + 2));
    const bottom = Math.min(27, Math.floor(y + 2));
    for (let row = Math.max(0, Math.ceil(y - 2)); row <= bottom; row++) {
      for (let col = Math.max(0, Math.ceil(x - 2)); col <= right; col++) {
        const ink = Math.max(0, 0.8 - (Math.hypot(col - x, row - y) / 2) ** 2);
        const index = row * 28 + col;
        values[index] += (1 - values[index]) * ink;
      }
    }
  }
  return values;
}

type NormData = { scale: number; centerX: number; centerY: number };
export function collectNormalizationData(values: number[], points: Point[]): NormData {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  let centerX = 0,
    centerY = 0,
    total = 0;

  values.forEach((v, n) => {
    const x = n % 28,
      y = Math.floor(n / 28);
    centerX += x * v;
    centerY += y * v;
    total += v;
    if (v > 0.05) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  });

  const scale = 20 / Math.max(1, right - left, bottom - top);
  if (!total || !points.length) return { scale: 1, centerX: 14, centerY: 14 };
  centerX /= total;
  centerY /= total;

  // Brush clipping can move a tiny stroke's pixel centroid far enough to lose every point.
  const visible = points.some(({ x, y }) => {
    const dx = (x - centerX) * scale;
    const dy = (y - centerY) * scale;
    return dx >= -14 && dx <= 13 && dy >= -14 && dy <= 13;
  });
  if (visible) return { scale, centerX, centerY };

  left = top = Infinity;
  right = bottom = -Infinity;
  for (const { x, y } of points) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return {
    scale: 20 / Math.max(1, right - left, bottom - top),
    centerX: (left + right) / 2,
    centerY: (top + bottom) / 2,
  };
}

export function applyNormalizationTransformation(
  points: Point[],
  data: NormData,
  time = 1
): Point[] {
  const { scale, centerX, centerY } = data;
  return points.map((p) => {
    const tx = (p.x - centerX) * scale + 14;
    const ty = (p.y - centerY) * scale + 14;
    return { x: p.x + (tx - p.x) * time, y: p.y + (ty - p.y) * time };
  });
}
