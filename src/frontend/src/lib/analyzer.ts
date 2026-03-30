export interface CheckResult {
  name: string;
  passed: boolean;
  score: number;
  weight: number;
  description: string;
  detail: string;
}

export interface AnalysisResult {
  score: number;
  verdict: "LIKELY AUTHENTIC" | "SUSPICIOUS" | "LIKELY FAKE";
  checks: CheckResult[];
  findings: string[];
  flaggedRegions: {
    x: number;
    y: number;
    w: number;
    h: number;
    label: string;
  }[];
  width: number;
  height: number;
  fileSize: number;
  duration: number;
  fileType: string;
  lastModified?: number;
}

function getVariance(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
}

function hashBlock(
  data: Uint8ClampedArray,
  offset: number,
  stride: number,
  blockSize: number,
): string {
  let hash = 0;
  for (let row = 0; row < blockSize; row++) {
    for (let col = 0; col < blockSize; col++) {
      const i = (offset + row * stride + col) * 4;
      hash =
        (hash * 31 + data[i] * 1000003 + data[i + 1] * 1009 + data[i + 2]) &
        0xffffffff;
    }
  }
  return hash.toString(16);
}

/** Yield to the browser so animations and UI remain responsive */
function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export async function analyzeImage(
  file: File,
  imageElement: HTMLImageElement,
): Promise<AnalysisResult> {
  const startTime = performance.now();
  const checks: CheckResult[] = [];
  const findings: string[] = [];
  const flaggedRegions: AnalysisResult["flaggedRegions"] = [];

  // Downscale to max 800px to keep analysis fast regardless of source resolution
  const MAX_DIM = 800;
  const origW = imageElement.naturalWidth;
  const origH = imageElement.naturalHeight;
  const scale = Math.min(1, MAX_DIM / Math.max(origW, origH));
  const w = Math.round(origW * scale);
  const h = Math.round(origH * scale);

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  canvas.width = w;
  canvas.height = h;
  ctx.drawImage(imageElement, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const pixels = imageData.data;

  await yieldToBrowser();

  // ── CHECK 1: Aspect Ratio ──
  const ratio = origW / origH;
  const commonRatios = [
    { r: 16 / 9, label: "16:9" },
    { r: 4 / 3, label: "4:3" },
    { r: 1, label: "1:1" },
    { r: 9 / 16, label: "9:16" },
    { r: 3 / 4, label: "3:4" },
    { r: 21 / 9, label: "21:9" },
    { r: 2 / 3, label: "2:3" },
    { r: 3 / 2, label: "3:2" },
  ];
  const minRatioDiff = Math.min(
    ...commonRatios.map((cr) => Math.abs(ratio - cr.r)),
  );
  const ratioScore = Math.max(0, 100 - minRatioDiff * 300);
  const ratioPassed = ratioScore >= 40;
  checks.push({
    name: "Aspect Ratio",
    passed: ratioPassed,
    score: ratioScore,
    weight: 5,
    description:
      "Checks if the image dimensions match common screenshot aspect ratios",
    detail: `${origW}×${origH} (ratio ${ratio.toFixed(2)}) — closest standard: ${
      commonRatios.reduce((a, b) =>
        Math.abs(a.r - ratio) < Math.abs(b.r - ratio) ? a : b,
      ).label
    }`,
  });
  if (!ratioPassed)
    findings.push(
      `Unusual aspect ratio ${ratio.toFixed(2)} doesn't match common screen formats`,
    );

  // ── CHECK 2: File Size vs Dimensions ──
  const megapixels = (origW * origH) / 1e6;
  const bytesPerMp = file.size / megapixels;
  let fileSizeScore: number;
  let fileSizeDetail: string;
  if (bytesPerMp < 1000) {
    fileSizeScore = 20;
    fileSizeDetail = `Very small file (${(file.size / 1024).toFixed(1)} KB) for ${origW}×${origH} — suspicious compression`;
    findings.push(
      "Extremely low file size relative to image dimensions suggests editing artifacts",
    );
  } else if (bytesPerMp < 5000) {
    fileSizeScore = 55;
    fileSizeDetail = "Below average bytes-per-megapixel ratio";
  } else if (bytesPerMp < 200000) {
    fileSizeScore = 90;
    fileSizeDetail = `Normal compression ratio (${(bytesPerMp / 1000).toFixed(1)} KB/MP)`;
  } else {
    fileSizeScore = 70;
    fileSizeDetail =
      "Unusually high file size — possible raw or reprocessed image";
  }
  checks.push({
    name: "File Size Ratio",
    passed: fileSizeScore >= 50,
    score: fileSizeScore,
    weight: 15,
    description:
      "Compares file size to pixel count to detect over/under compression",
    detail: fileSizeDetail,
  });

  await yieldToBrowser();

  // ── CHECK 3: JPEG Artifact Analysis ──
  const BLOCK = 8;
  const sampleCount = Math.min(150, Math.floor((w / BLOCK) * (h / BLOCK)));
  const blockVariances: number[] = [];
  const sampledPositions: { bx: number; by: number; variance: number }[] = [];

  for (let i = 0; i < sampleCount; i++) {
    const bx = Math.floor(Math.random() * Math.floor(w / BLOCK)) * BLOCK;
    const by = Math.floor(Math.random() * Math.floor(h / BLOCK)) * BLOCK;
    let sum = 0;
    let sum2 = 0;
    const n = BLOCK * BLOCK;
    for (let row = 0; row < BLOCK; row++) {
      for (let col = 0; col < BLOCK; col++) {
        const idx = ((by + row) * w + (bx + col)) * 4;
        const lum =
          0.299 * pixels[idx] +
          0.587 * pixels[idx + 1] +
          0.114 * pixels[idx + 2];
        sum += lum;
        sum2 += lum * lum;
      }
    }
    const mean = sum / n;
    const v = sum2 / n - mean * mean;
    blockVariances.push(v);
    sampledPositions.push({ bx, by, variance: v });
  }

  const avgVariance =
    blockVariances.reduce((a, b) => a + b, 0) / blockVariances.length;
  const highVarianceCount = blockVariances.filter((v) => v > 2000).length;
  const highVarianceRatio = highVarianceCount / sampleCount;

  for (const b of sampledPositions
    .filter((p) => p.variance > 3000)
    .slice(0, 5)) {
    flaggedRegions.push({
      x: b.bx,
      y: b.by,
      w: BLOCK * 4,
      h: BLOCK * 4,
      label: "Artifact",
    });
  }

  let artifactScore: number;
  if (avgVariance < 50 && highVarianceRatio > 0.3) {
    artifactScore = 30;
    findings.push(
      `High JPEG artifact density (${(highVarianceRatio * 100).toFixed(0)}% of sampled blocks) suggests re-compression`,
    );
  } else if (highVarianceRatio > 0.5) {
    artifactScore = 45;
    findings.push("Elevated re-compression artifacts detected");
  } else {
    artifactScore = 75 + Math.min(25, (1 - highVarianceRatio) * 25);
  }
  checks.push({
    name: "JPEG Artifact Score",
    passed: artifactScore >= 50,
    score: artifactScore,
    weight: 20,
    description:
      "Detects over-compression or re-encoding artifacts from editing",
    detail: `Avg block variance: ${avgVariance.toFixed(1)}, High-artifact blocks: ${(highVarianceRatio * 100).toFixed(1)}%`,
  });

  await yieldToBrowser();

  // ── CHECK 4: Clone Detection (32×32 tiles) ──
  const TILE = 32;
  const tileHashes = new Map<string, number>();
  const duplicateTiles: { x: number; y: number }[] = [];
  const tilesX = Math.floor(w / TILE);
  const tilesY = Math.floor(h / TILE);
  const maxTiles = Math.min(tilesX * tilesY, 200);
  const tileStep = Math.max(1, Math.floor((tilesX * tilesY) / maxTiles));

  for (let ty = 0; ty < tilesY; ty++) {
    for (let tx = 0; tx < tilesX; tx += tileStep) {
      const tileX = tx * TILE;
      const tileY = ty * TILE;
      const h2 = hashBlock(pixels, tileY * w + tileX, w, TILE);
      if (tileHashes.has(h2)) {
        duplicateTiles.push({ x: tileX, y: tileY });
        if (duplicateTiles.length <= 3)
          flaggedRegions.push({
            x: tileX,
            y: tileY,
            w: TILE,
            h: TILE,
            label: "Clone",
          });
      } else {
        tileHashes.set(h2, tx + ty * tilesX);
      }
    }
  }

  const duplicateRatio = duplicateTiles.length / Math.max(1, maxTiles);
  let cloneScore: number;
  if (duplicateRatio > 0.1) {
    cloneScore = 20;
    findings.push(
      `${duplicateTiles.length} duplicate tile regions detected — possible clone stamping`,
    );
  } else if (duplicateRatio > 0.05) {
    cloneScore = 55;
  } else {
    cloneScore = 90;
  }
  checks.push({
    name: "Clone Detection",
    passed: cloneScore >= 50,
    score: cloneScore,
    weight: 20,
    description:
      "Detects copy-paste or clone stamp manipulation via tile hash matching",
    detail: `${duplicateTiles.length} duplicate tiles found out of ${maxTiles} sampled (${(duplicateRatio * 100).toFixed(1)}%)`,
  });

  await yieldToBrowser();

  // ── CHECK 5: Edge Inconsistency ──
  const edgeSamples: number[] = [];
  const edgeStride = Math.max(1, Math.floor((w * h) / 3000));
  for (let i = edgeStride; i < w * h - edgeStride; i += edgeStride) {
    const idx = i * 4;
    const prevIdx = (i - 1) * 4;
    const dr = pixels[idx] - pixels[prevIdx];
    const dg = pixels[idx + 1] - pixels[prevIdx + 1];
    const db = pixels[idx + 2] - pixels[prevIdx + 2];
    edgeSamples.push(Math.sqrt(dr * dr + dg * dg + db * db));
  }
  const edgeVariance = getVariance(edgeSamples);
  const sharpEdgeRatio =
    edgeSamples.filter((e) => e > 100).length / edgeSamples.length;

  let edgeScore: number;
  if (sharpEdgeRatio > 0.15) {
    edgeScore = 35;
    findings.push(
      `Unusually high proportion of sharp edge transitions (${(sharpEdgeRatio * 100).toFixed(1)}%) suggests compositing`,
    );
  } else if (sharpEdgeRatio > 0.08) {
    edgeScore = 60;
  } else {
    edgeScore = 85;
  }
  checks.push({
    name: "Edge Consistency",
    passed: edgeScore >= 50,
    score: edgeScore,
    weight: 20,
    description:
      "Analyzes edge sharpness distribution for signs of image compositing",
    detail: `Edge variance: ${edgeVariance.toFixed(1)}, Sharp edges: ${(sharpEdgeRatio * 100).toFixed(1)}%`,
  });

  await yieldToBrowser();

  // ── CHECK 6: Color Distribution ──
  const rHist = new Array(16).fill(0);
  const gHist = new Array(16).fill(0);
  const bHist = new Array(16).fill(0);
  const colorPixelStep = Math.max(1, Math.floor(pixels.length / (4 * 1500)));
  let sampledPixels = 0;
  for (let i = 0; i < pixels.length; i += 4 * colorPixelStep) {
    rHist[pixels[i] >> 4]++;
    gHist[pixels[i + 1] >> 4]++;
    bHist[pixels[i + 2] >> 4]++;
    sampledPixels++;
  }
  const rNorm = rHist.map((v) => v / sampledPixels);
  const gNorm = gHist.map((v) => v / sampledPixels);
  const bNorm = bHist.map((v) => v / sampledPixels);
  const uniformExpected = 1 / 16;
  const uniformityScore = Math.max(
    0,
    Math.min(
      1,
      (3 -
        getVariance(rNorm.map((v) => v - uniformExpected)) * 100 -
        getVariance(gNorm.map((v) => v - uniformExpected)) * 100 -
        getVariance(bNorm.map((v) => v - uniformExpected)) * 100) /
        3,
    ),
  );
  const emptyBins = [...rNorm, ...gNorm, ...bNorm].filter(
    (v) => v === 0,
  ).length;
  let colorScore: number;
  if (emptyBins > 20) {
    colorScore = 40;
    findings.push(
      `Sparse color histogram (${emptyBins} empty bins) — may indicate artificial generation`,
    );
  } else if (uniformityScore < 0.5) {
    colorScore = 60;
  } else {
    colorScore = 80;
  }
  checks.push({
    name: "Color Distribution",
    passed: colorScore >= 50,
    score: colorScore,
    weight: 10,
    description:
      "Checks if the color histogram looks natural or artificially uniform",
    detail: `Empty histogram bins: ${emptyBins}/48, Uniformity index: ${(uniformityScore * 100).toFixed(1)}%`,
  });

  await yieldToBrowser();

  // ── CHECK 7: Noise Pattern ──
  const noiseResiduals: number[] = [];
  const noiseStep = Math.max(1, Math.floor((w * h) / 1500));
  for (let i = noiseStep; i < w * h - w - 1; i += noiseStep) {
    const x = i % w;
    if (x === 0 || x >= w - 1) continue;
    const idx = i * 4;
    const lum =
      0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2];
    const rIdx = (i + 1) * 4;
    const dIdx = (i + w) * 4;
    const lumR =
      0.299 * pixels[rIdx] +
      0.587 * pixels[rIdx + 1] +
      0.114 * pixels[rIdx + 2];
    const lumD =
      0.299 * pixels[dIdx] +
      0.587 * pixels[dIdx + 1] +
      0.114 * pixels[dIdx + 2];
    noiseResiduals.push(lum - (lum + lumR + lumD) / 3);
  }
  const noiseStdDev = Math.sqrt(getVariance(noiseResiduals));
  let noiseScore: number;
  let noiseDescription: string;
  if (noiseStdDev < 2) {
    noiseScore = 35;
    noiseDescription = "suspiciously flat";
    findings.push(
      "Suspiciously low noise pattern — may indicate AI generation or heavy smoothing",
    );
  } else if (noiseStdDev < 5) {
    noiseScore = 65;
    noiseDescription = "low";
  } else if (noiseStdDev <= 25) {
    noiseScore = 90;
    noiseDescription = "natural";
  } else {
    noiseScore = 60;
    noiseDescription = "high";
    findings.push(
      "Unusually high noise — possible heavy editing or re-encoding",
    );
  }
  checks.push({
    name: "Noise Pattern",
    passed: noiseScore >= 50,
    score: noiseScore,
    weight: 10,
    description:
      "Analyzes pixel noise residuals to detect AI-generated or synthetically smoothed images",
    detail: `Noise std dev: ${noiseStdDev.toFixed(2)}, pattern: ${noiseDescription}`,
  });

  await yieldToBrowser();

  // ── CHECK 8: Text Sharpness ──
  let sharpTransitions = 0;
  let totalTransitions = 0;
  const textRowStep = Math.max(1, Math.floor(h / 100));
  for (let row = 0; row < h; row += textRowStep) {
    for (let col = 1; col < w; col++) {
      const idx = (row * w + col) * 4;
      const prevIdx2 = (row * w + col - 1) * 4;
      const lumCur =
        0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2];
      const lumPrev =
        0.299 * pixels[prevIdx2] +
        0.587 * pixels[prevIdx2 + 1] +
        0.114 * pixels[prevIdx2 + 2];
      totalTransitions++;
      if (Math.abs(lumCur - lumPrev) > 80) sharpTransitions++;
    }
  }
  const sharpRatio =
    totalTransitions > 0 ? sharpTransitions / totalTransitions : 0;
  let sharpScore: number;
  let sharpLabel: string;
  if (sharpRatio < 0.001) {
    sharpScore = 40;
    sharpLabel = "very blurry";
    findings.push(
      "Very low text sharpness — screenshot may be blurry or artificially smoothed",
    );
  } else if (sharpRatio < 0.003) {
    sharpScore = 65;
    sharpLabel = "soft";
  } else {
    sharpScore = 88;
    sharpLabel = "crisp";
  }
  checks.push({
    name: "Text Sharpness",
    passed: sharpScore >= 50,
    score: sharpScore,
    weight: 10,
    description:
      "Measures high-contrast horizontal transitions to assess text and UI element clarity",
    detail: `Sharp transitions: ${(sharpRatio * 100).toFixed(2)}%, Text clarity: ${sharpLabel}`,
  });

  // ── Overall Score ──
  const totalWeight = checks.reduce((sum, c) => sum + c.weight, 0);
  const weightedScore =
    checks.reduce((sum, c) => sum + c.score * c.weight, 0) / totalWeight;
  const score = Math.round(Math.max(0, Math.min(100, weightedScore)));

  let verdict: AnalysisResult["verdict"];
  if (score >= 75) verdict = "LIKELY AUTHENTIC";
  else if (score >= 45) verdict = "SUSPICIOUS";
  else verdict = "LIKELY FAKE";

  return {
    score,
    verdict,
    checks,
    findings,
    flaggedRegions,
    width: origW,
    height: origH,
    fileSize: file.size,
    duration: performance.now() - startTime,
    fileType: file.type,
    lastModified: file.lastModified,
  };
}
