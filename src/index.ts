type Bounds = {
  start: {
    x: number;
    y: number;
  };
  end: {
    x: number;
    y: number;
  };
};

type LinearApproximation = {
  slope: number;
  intercept: number;
  bounds: Bounds;
};

type CircularApproximation = {
  center: {
    x: number;
    y: number;
  };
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

const canvas = document.getElementById("spiralCanvas") as HTMLCanvasElement;
const ctx = canvas.getContext("2d");

const chunkSize = 10;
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

const getChunkIndex = (
  x: number,
  y: number,
): { chunkX: number; chunkY: number } => {
  const chunkX = Math.floor(x / chunkSize);
  const chunkY = Math.floor(y / chunkSize);
  return { chunkX, chunkY };
};

const drawSpiral = ({
  centerX,
  centerY,
  maxRadius,
  direction,
  numTurns,
  pointsPerTurn,
  startAngle,
  endAngle,
}: {
  centerX: number;
  centerY: number;
  maxRadius: number;
  numTurns: number;
  pointsPerTurn: number;
  direction: number;
  startAngle: number;
  endAngle: number;
}) => {
  const getPointAtIndex = (index: number) => {
    const angle =
      (index / pointsPerTurn) * 2 * Math.PI * direction + startAngle;
    const radius = (index / (numTurns * pointsPerTurn)) * maxRadius;

    const x = centerX + radius * Math.cos(angle);
    const y = centerY + radius * Math.sin(angle);

    return { x, y };
  };

  const deriveLinearApproximation = (
    startIndex: number,
    endIndex: number,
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
  ): CircularApproximation => {
    const { x: startX, y: startY } = getPointAtIndex(startIndex);
    const { x: midX, y: midY } = getPointAtIndex((startIndex + endIndex) / 2);
    const { x: endX, y: endY } = getPointAtIndex(endIndex);

    const d =
      2 *
      (startX * (midY - endY) +
        midX * (endY - startY) +
        endX * (startY - midY));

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

  ctx.beginPath();
  ctx.moveTo(centerX, centerY);

  let { chunkX: previousChunkX, chunkY: previousChunkY } = getChunkIndex(
    centerX,
    centerY,
  );

  let chunkEntryPointIndex = 0;

  for (let i = 0; i <= numTurns * pointsPerTurn; i++) {
    const { x, y } = getPointAtIndex(i);
    const { chunkX, chunkY } = getChunkIndex(x, y);

    if (chunkX !== previousChunkX || chunkY !== previousChunkY) {
      chunks[previousChunkX][previousChunkY].push({
        linear: deriveLinearApproximation(chunkEntryPointIndex, i),
        circular: deriveCircularApproximation(chunkEntryPointIndex, i),
      });
      chunkEntryPointIndex = i;

      previousChunkX = chunkX;
      previousChunkY = chunkY;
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

drawSpiral({
  centerX: bounds.width / 2,
  centerY: bounds.height / 2,
  startAngle: 0,
  endAngle: 2 * Math.PI,
  maxRadius: 100,
  numTurns: 1,
  pointsPerTurn: 1000,
  direction: 1,
});

const drawChunk = (
  chunkX: number,
  chunkY: number,
  mode: "linear" | "circular",
) => {
  const width = chunkSize;
  const height = chunkSize;
  const chunkData = chunks[chunkX][chunkY];

  const chunkStartX = chunkX * chunkSize;
  const chunkStartY = chunkY * chunkSize;

  ctx.fillStyle = utils.isEmpty(chunkData)
    ? "rgba(225,225,225,0.5)"
    : "rgba(0,225,0,0.1)";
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

for (let chunkX = 0; chunkX < chunks.length; chunkX++) {
  for (let chunkY = 0; chunkY < chunks[chunkX].length; chunkY++) {
    drawChunk(chunkX, chunkY, "circular");
  }
}
