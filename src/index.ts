type Point = {
  x: number;
  y: number;
};

type Bounds = {
  start: Point;
  end: Point;
};

type LinearApproximation = {
  slope: number;
  intercept: number;
  bounds: Bounds;
};

type CircularApproximation = {
  center: Point;
  radius: number;
  bounds: Bounds;
  startAngle: number;
  endAngle: number;
  sweep: number;
};

type Approximation = {
  linear: LinearApproximation;
  circular: CircularApproximation;
};

type SpiralDrawingParams = {
  center: Point;
  maxRadius: number;
  numTurns: number;
  pointsPerTurn: number;
  direction: number;
  startAngle: number;
};

type SpiralDrawingResult = {
  endPoint: Point;
  startPoint: Point;
  lastTurnChunks: [number, number][];
};

type BranchDrawingParams = {
  startPoint: Point;
  endPoint: Point;
  points: number;
};

const canvas = document.getElementById("spiralCanvas") as HTMLCanvasElement;
const ctx = canvas.getContext("2d");

const chunkSize = 10;
const baseDistanceBetweenLoops = 20;

const chunks: Approximation[][][] = Array.from(
  { length: Math.ceil(window.innerWidth / chunkSize) },
  () =>
    Array.from({ length: Math.ceil(window.innerHeight / chunkSize) }, () => []),
);

const bounds = {
  width: window.innerWidth,
  height: window.innerHeight,
};

const utils = {
  isNil: (value: any): value is null | undefined =>
    value === null || value === undefined,
  isEmpty: (value: any): boolean =>
    value === null || value === undefined || value.length === 0,
};

if (utils.isNil(ctx)) {
  throw new Error("Failed to get 2D context");
}

const lerp = (a: Point, b: Point, t: number): Point => {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
};

const getChunkIndex = (
  x: number,
  y: number,
): { chunkX: number; chunkY: number } => {
  const chunkX = Math.floor(x / chunkSize);
  const chunkY = Math.floor(y / chunkSize);
  return { chunkX, chunkY };
};

const deriveSpiralParams = (
  baseParams: SpiralDrawingParams,
  endPoint: Point,
): SpiralDrawingParams => {
  const { x: centerX, y: centerY } = baseParams.center;

  const actualRadius = Math.hypot(endPoint.x - centerX, endPoint.y - centerY);
  const actualAngle = Math.atan2(endPoint.y - centerY, endPoint.x - centerX);

  return {
    ...baseParams,
    maxRadius: actualRadius,
    startAngle: actualAngle,
    numTurns: Math.floor(
      actualRadius / (baseDistanceBetweenLoops * (1 - 0.4 * Math.random())),
    ),
  };
};

const getPointOnLine = (
  slope: number,
  basePoint: Point,
  distance: number,
): { x: number; y: number } => {
  const angle = Math.atan(slope);

  const deltaX = distance * Math.cos(angle);
  const deltaY = distance * Math.sin(angle);
  return {
    x: basePoint.x + deltaX,
    y: basePoint.y + deltaY,
  };
};

const deriveLinearApproximation = (
  startIndex: number,
  endIndex: number,
  getPointAtIndex: (index: number) => Point,
): LinearApproximation => {
  const { x: startX, y: startY } = getPointAtIndex(startIndex);
  const { x: endX, y: endY } = getPointAtIndex(endIndex);

  const slope = (endY - startY) / (endX - startX);
  const intercept = startY - slope * startX;

  return {
    slope,
    intercept,
    bounds: {
      start: { x: startX, y: startY },
      end: { x: endX, y: endY },
    },
  };
};

const deriveCircularApproximation = (
  startIndex: number,
  endIndex: number,
  getPointAtIndex: (index: number) => Point,
): CircularApproximation => {
  const { x: startX, y: startY } = getPointAtIndex(startIndex);
  const { x: midX, y: midY } = getPointAtIndex((startIndex + endIndex) / 2);
  const { x: endX, y: endY } = getPointAtIndex(endIndex);

  const d =
    2 *
    (startX * (midY - endY) + midX * (endY - startY) + endX * (startY - midY));

  const h =
    ((startX ** 2 + startY ** 2) * (midY - endY) +
      (midX ** 2 + midY ** 2) * (endY - startY) +
      (endX ** 2 + endY ** 2) * (startY - midY)) /
    d;

  const k =
    ((startX ** 2 + startY ** 2) * (endX - midX) +
      (midX ** 2 + midY ** 2) * (startX - endX) +
      (endX ** 2 + endY ** 2) * (midX - startX)) /
    d;

  const r = Math.hypot(startX - h, startY - k);

  const startAngle = Math.atan2(startY - k, startX - h);
  const midAngle = Math.atan2(midY - k, midX - h);
  const endAngle = Math.atan2(endY - k, endX - h);

  const TAU = 2 * Math.PI;

  const ccwDelta = (a: number, b: number) => (b - a + TAU) % TAU;

  const ccwSweep = ccwDelta(startAngle, endAngle);
  const midSweep = ccwDelta(startAngle, midAngle);

  const sweep =
    midSweep <= ccwSweep
      ? ccwSweep // CCW arc
      : ccwSweep - TAU; // C

  return {
    center: { x: h, y: k },
    radius: r,
    bounds: {
      start: { x: startX, y: startY },
      end: { x: endX, y: endY },
    },
    startAngle: Math.atan2(startY - k, startX - h),
    endAngle: Math.atan2(endY - k, endX - h),
    sweep,
  };
};

const movePointAwayFrom = (
  pointA: Point,
  pointB: Point,
  distance: number,
): Point => {
  const dx = pointA.x - pointB.x;
  const dy = pointA.y - pointB.y;

  const length = Math.hypot(dx, dy);

  return {
    x: pointA.x + (dx / length) * distance,
    y: pointA.y + (dy / length) * distance,
  };
};

const drawSpiral = ({
  center: { x: centerX, y: centerY },
  maxRadius,
  direction,
  numTurns,
  pointsPerTurn,
  startAngle,
}: SpiralDrawingParams): SpiralDrawingResult | null => {
  if (numTurns === 0) {
    return null;
  }

  const getPointAtIndex = (index: number) => {
    const angle =
      (index / pointsPerTurn) * 2 * Math.PI * direction + startAngle;
    const radius = (index / (numTurns * pointsPerTurn)) * maxRadius;

    const x = centerX + radius * Math.cos(angle);
    const y = centerY + radius * Math.sin(angle);

    return { x, y };
  };

  ctx.beginPath();
  ctx.moveTo(centerX, centerY);

  let { chunkX: previousChunkX, chunkY: previousChunkY } = getChunkIndex(
    centerX,
    centerY,
  );

  let chunkEntryPointIndex = 0;
  let isLastTurn = false;
  const lastTurnChunks: [number, number][] = [];

  for (let i = 0; i <= numTurns * pointsPerTurn; i++) {
    const { x, y } = getPointAtIndex(i);
    const { chunkX, chunkY } = getChunkIndex(x, y);

    if (i >= (numTurns - 1) * pointsPerTurn) {
      isLastTurn = true;
      lastTurnChunks.push([chunkX, chunkY]);
    }

    if (chunkX !== previousChunkX || chunkY !== previousChunkY) {
      chunks[previousChunkX][previousChunkY].push({
        linear: deriveLinearApproximation(
          chunkEntryPointIndex,
          i,
          getPointAtIndex,
        ),
        circular: deriveCircularApproximation(
          chunkEntryPointIndex,
          i,
          getPointAtIndex,
        ),
      });
      chunkEntryPointIndex = i;

      previousChunkX = chunkX;
      previousChunkY = chunkY;

      if (isLastTurn) {
        lastTurnChunks.push([chunkX, chunkY]);
      }
    }

    ctx.lineTo(x, y);
  }

  const { x: endX, y: endY } = getPointAtIndex(numTurns * pointsPerTurn);

  const { chunkX: endChunkX, chunkY: endChunkY } = getChunkIndex(endX, endY);

  chunks[endChunkX][endChunkY].push({
    linear: deriveLinearApproximation(
      chunkEntryPointIndex,
      numTurns * pointsPerTurn,
      getPointAtIndex,
    ),
    circular: deriveCircularApproximation(
      chunkEntryPointIndex,
      numTurns * pointsPerTurn,
      getPointAtIndex,
    ),
  });

  ctx.strokeStyle = "#333";
  ctx.lineWidth = 2;
  ctx.stroke();

  return {
    endPoint: getPointAtIndex(numTurns * pointsPerTurn + 1),
    lastTurnChunks,
    startPoint: { x: centerX, y: centerY },
  };
};

const drawBranch = ({ startPoint, endPoint, points }: BranchDrawingParams) => {
  const dx = endPoint.x - startPoint.x;
  const dy = endPoint.y - startPoint.y;

  const length = Math.hypot(dx, dy);

  const ux = dx / length;
  const uy = dy / length;

  const nx = -uy;
  const ny = ux;

  const getBendBias = (t: number) => {
    const b = 1;
    const a = 1;
    return b * Math.pow(t, a) * Math.pow(1 - t, b);
  };

  const getPointAtIndex = (index: number) => {
    const t = index / points;
    const bendBias = getBendBias(t);
    const lerped = lerp(startPoint, endPoint, t);

    return {
      x: lerped.x + nx * bendBias * Math.sin(Math.PI * t),
      y: lerped.y + ny * bendBias * Math.sin(Math.PI * t),
    };
  };

  ctx.beginPath();
  ctx.moveTo(startPoint.x, startPoint.y);

  let { chunkX: previousChunkX, chunkY: previousChunkY } = getChunkIndex(
    startPoint.x,
    startPoint.y,
  );

  let chunkEntryPointIndex = 0;
  let isLastTurn = false;
  const lastTurnChunks: [number, number][] = [[previousChunkX, previousChunkY]];

  for (let i = 0; i <= points; i++) {
    const { x, y } = getPointAtIndex(i);
    const { chunkX, chunkY } = getChunkIndex(x, y);

    if (chunkX !== previousChunkX || chunkY !== previousChunkY) {
      chunks[previousChunkX][previousChunkY].push({
        linear: deriveLinearApproximation(
          chunkEntryPointIndex,
          i,
          getPointAtIndex,
        ),
        circular: deriveCircularApproximation(
          chunkEntryPointIndex,
          i,
          getPointAtIndex,
        ),
      });
      chunkEntryPointIndex = i;

      previousChunkX = chunkX;
      previousChunkY = chunkY;

      if (isLastTurn) {
        lastTurnChunks.push([chunkX, chunkY]);
      }
    }

    ctx.lineTo(x, y);
  }

  ctx.strokeStyle = "#333";
  ctx.lineWidth = 2;
  ctx.stroke();
};

const initializeCanvas = () => {
  canvas.width = bounds.width;
  canvas.height = bounds.height;
};

const getRandomCenter = () => {
  const x = Math.random() * bounds.width;
  const y = Math.random() * bounds.height;
  return { x, y };
};

initializeCanvas();

const drawChunk = (
  chunkX: number,
  chunkY: number,
  mode: "linear" | "circular" | "none",
  color?: string,
) => {
  const width = chunkSize;
  const height = chunkSize;
  const chunkData = chunks[chunkX][chunkY];

  const chunkStartX = chunkX * chunkSize;
  const chunkStartY = chunkY * chunkSize;

  ctx.fillStyle =
    color ||
    (utils.isEmpty(chunkData) ? "rgba(225,225,225,0.5)" : "rgba(0,225,0,0.1)");
  ctx.fillRect(chunkStartX, chunkStartY, width, height);
  ctx.strokeStyle = utils.isEmpty(chunkData)
    ? "rgba(0,0,0,0.1)"
    : "rgba(0,225,0,0.1)";
  ctx.strokeRect(chunkStartX, chunkStartY, width, height);

  for (const approximation of chunkData) {
    const pointSize = 3;

    if (mode === "linear") {
      const { bounds } = approximation.linear;

      ctx.beginPath();
      ctx.arc(bounds.start.x, bounds.start.y, pointSize, 0, 2 * Math.PI);
      ctx.fillStyle = "rgba(255,0,0,0.5)";
      ctx.fill();
      ctx.arc(bounds.end.x, bounds.end.y, pointSize, 0, 2 * Math.PI);
      ctx.fillStyle = "rgba(255,0,0,0.5)";
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(bounds.start.x, bounds.start.y);
      ctx.lineTo(bounds.end.x, bounds.end.y);
      ctx.strokeStyle = "rgba(255,0,0,0.5)";
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (mode === "circular") {
      const { bounds, radius, center, endAngle, startAngle, sweep } =
        approximation.circular;

      ctx.beginPath();
      ctx.arc(bounds.start.x, bounds.start.y, pointSize, 0, 2 * Math.PI);
      ctx.fillStyle = "rgba(255,0,0,0.5)";
      ctx.fill();
      ctx.arc(bounds.end.x, bounds.end.y, pointSize, 0, 2 * Math.PI);
      ctx.fillStyle = "rgba(255,0,0,0.5)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(center.x, center.y, radius, startAngle, endAngle, sweep < 0);
      ctx.strokeStyle = "rgba(0,0,255,0.5)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
};

const drawingResult = drawSpiral({
  center: { x: bounds.width / 2, y: bounds.height / 2 },
  startAngle: 0,
  maxRadius: 100,
  numTurns: 100 / baseDistanceBetweenLoops,
  pointsPerTurn: 1000,
  direction: 1,
});

drawingResult?.lastTurnChunks.forEach((chunk, index, all) => {
  const isLast = index === all.length - 1;
  if (Math.random() < 0.005 || isLast) {
    const chunkData = chunks[chunk[0]][chunk[1]];
    const randomEndPoint =
      chunkData[Math.floor(Math.random() * chunkData.length)].linear.bounds.end;

    const newPoint = movePointAwayFrom(
      randomEndPoint,
      drawingResult.startPoint,
      Math.random() * 80,
    );

    drawSpiral(
      deriveSpiralParams(
        {
          center: newPoint,
          startAngle: Math.random() * 2 * Math.PI,
          direction: isLast ? 1 : Math.random() < 0.5 ? -1 : 1,
          maxRadius: 50,
          numTurns: Math.floor(Math.random() * 5) + 1,
          pointsPerTurn: 1000,
        },
        randomEndPoint,
      ),
    );
  }
});

for (let chunkX = 0; chunkX < chunks.length; chunkX++) {
  for (let chunkY = 0; chunkY < chunks[chunkX].length; chunkY++) {
    drawChunk(chunkX, chunkY, "none");
  }
}
