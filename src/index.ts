type LinearApproximation = {
  slope: number;
  intercept: number;
  bounds: {
    start: {
      x: number;
      y: number;
    };
    end: {
      x: number;
      y: number;
    };
  };
};

const canvas = document.getElementById("spiralCanvas") as HTMLCanvasElement;
const ctx = canvas.getContext("2d");

const chunkSize = 20;
const chunks: LinearApproximation[][][] = Array.from(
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

const drawSpiral = (
  centerX: number,
  centerY: number,
  maxRadius: number = 100,
  numTurns: number = 5,
  pointsPerTurn: number = 100,
  direction: number = 1,
) => {
  ctx.beginPath();
  ctx.moveTo(centerX, centerY);

  let { chunkX: previousChunkX, chunkY: previousChunkY } = getChunkIndex(
    centerX,
    centerY,
  );

  let chunkEntryPointX = centerX;
  let chunkEntryPointY = centerY;

  for (let i = 0; i < numTurns * pointsPerTurn; i++) {
    const angle = (i / pointsPerTurn) * 2 * Math.PI * direction;
    const radius = (i / (numTurns * pointsPerTurn)) * maxRadius;
    const x = centerX + radius * Math.cos(angle);
    const y = centerY + radius * Math.sin(angle);

    const { chunkX, chunkY } = getChunkIndex(x, y);

    if (chunkX !== previousChunkX || chunkY !== previousChunkY) {
      const slope = (y - chunkEntryPointY) / (x - chunkEntryPointX);
      const intercept = chunkEntryPointY - slope * chunkEntryPointX;

      chunks[previousChunkX][previousChunkY].push({
        slope,
        intercept,
        bounds: {
          start: { x: chunkEntryPointX, y: chunkEntryPointY },
          end: { x, y },
        },
      });
      chunkEntryPointX = x;
      chunkEntryPointY = y;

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

drawSpiral(bounds.width / 2, bounds.height / 2, 200, 10, 100, 1);

const drawChunk = (chunkX: number, chunkY: number) => {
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

  for (const line of chunkData) {
    const { bounds } = line;

    ctx.beginPath();
    ctx.arc(bounds.start.x, bounds.start.y, 1, 0, 2 * Math.PI);
    ctx.fillStyle = "rgba(255,0,0,0.5)";
    ctx.fill();
    ctx.arc(bounds.end.x, bounds.end.y, 1, 0, 2 * Math.PI);
    ctx.fillStyle = "rgba(255,0,0,0.5)";
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(bounds.start.x, bounds.start.y);
    ctx.lineTo(bounds.end.x, bounds.end.y);
    ctx.strokeStyle = "rgba(255,0,0,0.5)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
};

for (let chunkX = 0; chunkX < chunks.length; chunkX++) {
  for (let chunkY = 0; chunkY < chunks[chunkX].length; chunkY++) {
    drawChunk(chunkX, chunkY);
  }
}
