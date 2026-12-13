export const GAME_ART = {
  titleKeyArt: '/src/assets/images/chicken_title_key_art_1797161145715.jpg',
  blueButtonRaw: '/src/assets/images/ui_arcade_blue_button_1797110154091.jpg',
  orangeButtonRaw: '/src/assets/images/ui_arcade_orange_button_1797110154037.jpg',
  circleBadgeRaw: '/src/assets/images/ui_arcade_circle_badge_1797110154381.jpg',
  chickenTrooperBack: '/src/assets/images/player_chicken_trooper_back_1797161904488.jpg',
  chickenCaptainBack: '/src/assets/images/player_chicken_captain_back_1797161905266.jpg',
  chickenTrooperSheet: '/src/assets/images/chicken_trooper_sheet_1797161144638.jpg',
  chickenCaptainSheet: '/src/assets/images/chicken_captain_sheet_1797161144720.jpg',
  chickenEnemySheet: '/src/assets/images/chicken_enemy_sheet_1797161144686.jpg',
  chickenBossSheet: '/src/assets/images/chicken_boss_sheet_1797161143815.jpg',
} as const;

export interface ProcessedPlates {
  blueButton: string;
  orangeButton: string;
  circleBadge: string;
}

/**
 * Flood-fills the dark navy backdrop from all 4 corners of generated glossy
 * arcade button images and trims tightly so every button renders with crisp
 * transparent edges and natural drop shadows.
 */
function keyOutOuterBackground(img: HTMLImageElement, tolerance: number): string {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return img.src;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return img.src;

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  const corners = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ];
  let refR = 0;
  let refG = 0;
  let refB = 0;
  for (const idx of corners) {
    refR += data[idx];
    refG += data[idx + 1];
    refB += data[idx + 2];
  }
  refR /= 4;
  refG /= 4;
  refB /= 4;

  const total = w * h;
  const visited = new Uint8Array(total);
  const mask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const seed = (x: number, y: number) => {
    const pos = y * w + x;
    if (!visited[pos]) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < w; x++) {
    seed(x, 0);
    seed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    seed(0, y);
    seed(w - 1, y);
  }

  const tolSq = tolerance * tolerance;
  const softSq = (tolerance + 20) * (tolerance + 20);

  while (head < tail) {
    const pos = queue[head++];
    const i = pos * 4;
    const dr = data[i] - refR;
    const dg = data[i + 1] - refG;
    const db = data[i + 2] - refB;
    const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    const distSq = dr * dr + dg * dg + db * db;

    if (distSq <= tolSq && lum < 75) {
      mask[pos] = 2;
      const x = pos % w;
      const y = (pos - x) / w;
      if (x > 0 && !visited[pos - 1]) {
        visited[pos - 1] = 1;
        queue[tail++] = pos - 1;
      }
      if (x < w - 1 && !visited[pos + 1]) {
        visited[pos + 1] = 1;
        queue[tail++] = pos + 1;
      }
      if (y > 0 && !visited[pos - w]) {
        visited[pos - w] = 1;
        queue[tail++] = pos - w;
      }
      if (y < h - 1 && !visited[pos + w]) {
        visited[pos + w] = 1;
        queue[tail++] = pos + w;
      }
    } else if (distSq <= softSq && lum < 85) {
      mask[pos] = 1;
    }
  }

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const pos = y * w + x;
      const i = pos * 4;
      if (mask[pos] === 2) {
        data[i + 3] = 0;
      } else {
        if (mask[pos] === 1) data[i + 3] = 135;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  if (maxX <= minX || maxY <= minY) return canvas.toDataURL('image/png');

  const pad = 4;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

  const out = document.createElement('canvas');
  out.width = sw;
  out.height = sh;
  const oCtx = out.getContext('2d');
  if (!oCtx) return canvas.toDataURL('image/png');
  oCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
  return out.toDataURL('image/png');
}

export interface NormalizedFrame {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface StudioPuppetCutout {
  fullCanvas: HTMLCanvasElement;
  bodyCanvas: HTMLCanvasElement;
  footLCanvas: HTMLCanvasElement;
  footRCanvas: HTMLCanvasElement;
  footLNormX: number;
  footRNormX: number;
  ankleNormY: number;
}

function chromaKeySubRect(
  srcCanvas: HTMLCanvasElement,
  x0: number,
  y0: number,
  qw: number,
  qh: number
): NormalizedFrame {
  const qCanvas = document.createElement('canvas');
  qCanvas.width = qw;
  qCanvas.height = qh;
  const qCtx = qCanvas.getContext('2d')!;
  qCtx.drawImage(srcCanvas, x0, y0, qw, qh, 0, 0, qw, qh);

  const imgData = qCtx.getImageData(0, 0, qw, qh);
  const data = imgData.data;
  const total = qw * qh;
  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const seed = (x: number, y: number) => {
    const pos = y * qw + x;
    if (!visited[pos]) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < qw; x++) {
    seed(x, 0);
    seed(x, qh - 1);
  }
  for (let y = 0; y < qh; y++) {
    seed(0, y);
    seed(qw - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    const i = pos * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const greenExcess = g - Math.max(r, b);

    if (greenExcess > 32 && g > 76) {
      isBg[pos] = 1;
      const x = pos % qw;
      const y = (pos - x) / qw;
      if (x > 0 && !visited[pos - 1]) {
        visited[pos - 1] = 1;
        queue[tail++] = pos - 1;
      }
      if (x < qw - 1 && !visited[pos + 1]) {
        visited[pos + 1] = 1;
        queue[tail++] = pos + 1;
      }
      if (y > 0 && !visited[pos - qw]) {
        visited[pos - qw] = 1;
        queue[tail++] = pos - qw;
      }
      if (y < qh - 1 && !visited[pos + qw]) {
        visited[pos + qw] = 1;
        queue[tail++] = pos + qw;
      }
    }
  }

  // Clear interior chroma pockets (e.g., gap between legs or under beak/handle)
  for (let pos = 0; pos < total; pos++) {
    if (isBg[pos]) continue;
    const i = pos * 4;
    const greenExcess = data[i + 1] - Math.max(data[i], data[i + 2]);
    if (greenExcess > 52 && data[i + 1] > 105) {
      isBg[pos] = 1;
    }
  }

  let minX = qw;
  let minY = qh;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < qh; y++) {
    for (let x = 0; x < qw; x++) {
      const pos = y * qw + x;
      const i = pos * 4;
      if (isBg[pos]) {
        data[i + 3] = 0;
        continue;
      }

      const nearBg =
        (x > 0 && isBg[pos - 1]) ||
        (x < qw - 1 && isBg[pos + 1]) ||
        (y > 0 && isBg[pos - qw]) ||
        (y < qh - 1 && isBg[pos + qw]);

      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const greenExcess = g - Math.max(r, b);

      if (nearBg && greenExcess > 6) {
        const alphaFactor = Math.max(0, Math.min(1, 1 - (greenExcess - 6) / 40));
        data[i + 3] = Math.round(255 * alphaFactor);
        data[i + 1] = Math.min(g, Math.max(r, b) + 3);
      } else if (greenExcess > 14) {
        data[i + 1] = Math.min(g, Math.max(r, b) + 8);
      }

      if (data[i + 3] > 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  qCtx.putImageData(imgData, 0, 0);
  if (maxX <= minX || maxY <= minY) {
    minX = 0;
    minY = 0;
    maxX = qw - 1;
    maxY = qh - 1;
  }

  return {
    canvas: qCanvas,
    w: qw,
    h: qh,
    minX,
    minY,
    maxX,
    maxY,
  };
}

export function extractSingleChromaFrame(img: HTMLImageElement): NormalizedFrame {
  const fullW = img.naturalWidth || img.width;
  const fullH = img.naturalHeight || img.height;
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = fullW;
  srcCanvas.height = fullH;
  const srcCtx = srcCanvas.getContext('2d')!;
  srcCtx.drawImage(img, 0, 0, fullW, fullH);
  const pad = Math.max(4, Math.round(fullW * 0.006));
  return chromaKeySubRect(srcCanvas, pad, pad, Math.max(16, fullW - pad * 2), Math.max(16, fullH - pad * 2));
}

/**
 * Slices a 2x2 generated character sprite sheet on pure chroma-green (#00FF00),
 * skips any thin center/outer divider lines, flood-fills green background,
 * and returns tightly measured frames.
 */
export function extractChromaQuadrantFrames(img: HTMLImageElement): NormalizedFrame[] {
  const fullW = img.naturalWidth || img.width;
  const fullH = img.naturalHeight || img.height;
  if (!fullW || !fullH) return [];

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = fullW;
  srcCanvas.height = fullH;
  const srcCtx = srcCanvas.getContext('2d')!;
  srcCtx.drawImage(img, 0, 0, fullW, fullH);

  const halfW = Math.floor(fullW / 2);
  const halfH = Math.floor(fullH / 2);
  const padOuter = Math.max(4, Math.round(fullW * 0.008));
  const padInner = Math.max(8, Math.round(fullW * 0.015));

  const quadrants = [
    { x0: padOuter, y0: padOuter, x1: halfW - padInner, y1: halfH - padInner },
    { x0: halfW + padInner, y0: padOuter, x1: fullW - padOuter, y1: halfH - padInner },
    { x0: padOuter, y0: halfH + padInner, x1: halfW - padInner, y1: fullH - padOuter },
    { x0: halfW + padInner, y0: halfH + padInner, x1: fullW - padOuter, y1: fullH - padOuter },
  ];

  return quadrants.map((q) =>
    chromaKeySubRect(srcCanvas, q.x0, q.y0, Math.max(16, q.x1 - q.x0), Math.max(16, q.y1 - q.y0))
  );
}

/**
 * Splits a clean studio character cutout into:
 * - bodyCanvas (upper torso + head + weapon + tail/cape)
 * - footLCanvas & footRCanvas (independently animated left and right chicken feet)
 * aligned to the exact same normalized square canvas for zero-jitter 60fps skeletal puppet animation.
 */
export function buildPuppetCutoutFromFrame(
  frame: NormalizedFrame,
  ankleRatio: number,
  footSplitRatio = 0.5,
  size = 512
): StudioPuppetCutout {
  const sw = frame.maxX - frame.minX + 1;
  const sh = frame.maxY - frame.minY + 1;
  const scale = Math.min((size * 0.86) / sw, (size * 0.86) / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  const footBottomY = Math.round(size * 0.94);
  const dx = Math.round(size / 2 - dw / 2);
  const dy = Math.round(footBottomY - dh);

  const fullCanvas = document.createElement('canvas');
  fullCanvas.width = size;
  fullCanvas.height = size;
  const fullCtx = fullCanvas.getContext('2d')!;
  fullCtx.imageSmoothingEnabled = true;
  fullCtx.imageSmoothingQuality = 'high';
  fullCtx.drawImage(frame.canvas, frame.minX, frame.minY, sw, sh, dx, dy, dw, dh);

  const cutY = Math.round(dy + dh * ankleRatio);
  const splitX = Math.round(dx + dw * footSplitRatio);

  // 1. Body Canvas (above ankle cut + tiny soft feather)
  const bodyCanvas = document.createElement('canvas');
  bodyCanvas.width = size;
  bodyCanvas.height = size;
  const bodyCtx = bodyCanvas.getContext('2d')!;
  bodyCtx.drawImage(fullCanvas, 0, 0);
  const bodyData = bodyCtx.getImageData(0, 0, size, size);
  const bd = bodyData.data;
  for (let y = Math.max(0, cutY - 3); y < size; y++) {
    const fade = y >= cutY + 2 ? 0 : Math.max(0, (cutY + 2 - y) / 5);
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      bd[i + 3] = Math.round(bd[i + 3] * fade);
    }
  }
  bodyCtx.putImageData(bodyData, 0, 0);

  // 2. Left & Right Foot Canvases (from cutY - 10 downward, split cleanly between left and right feet)
  const footLCanvas = document.createElement('canvas');
  footLCanvas.width = size;
  footLCanvas.height = size;
  const flCtx = footLCanvas.getContext('2d')!;

  const footRCanvas = document.createElement('canvas');
  footRCanvas.width = size;
  footRCanvas.height = size;
  const frCtx = footRCanvas.getContext('2d')!;

  const topFootY = Math.max(0, cutY - 10);
  const footH = size - topFootY;
  if (splitX > 0 && footH > 0) {
    flCtx.drawImage(fullCanvas, 0, topFootY, splitX, footH, 0, topFootY, splitX, footH);
  }
  if (size - splitX > 0 && footH > 0) {
    frCtx.drawImage(fullCanvas, splitX, topFootY, size - splitX, footH, splitX, topFootY, size - splitX, footH);
  }

  // Measure horizontal centroids of left & right feet for exact ankle pivots
  const measureCenterX = (c: HTMLCanvasElement, fallbackX: number) => {
    const d = c.getContext('2d')!.getImageData(0, topFootY, size, footH).data;
    let sumX = 0;
    let count = 0;
    for (let y = 0; y < footH; y++) {
      for (let x = 0; x < size; x++) {
        if (d[(y * size + x) * 4 + 3] > 64) {
          sumX += x;
          count++;
        }
      }
    }
    return count > 0 ? sumX / count : fallbackX;
  };

  const flCenterX = measureCenterX(footLCanvas, splitX - dw * 0.14);
  const frCenterX = measureCenterX(footRCanvas, splitX + dw * 0.14);

  return {
    fullCanvas,
    bodyCanvas,
    footLCanvas,
    footRCanvas,
    footLNormX: flCenterX / size - 0.5,
    footRNormX: frCenterX / size - 0.5,
    ankleNormY: 0.94 - cutY / size,
  };
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function recolorCanvasTier(
  src: HTMLCanvasElement,
  targetRgb: [number, number, number],
  mode: 'trooper' | 'captain'
): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(src, 0, 0);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const [tr, tg, tb] = targetRgb;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 24) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    if (mode === 'trooper') {
      // Shift blue helmet, cyan blaster accents, and brown tactical vest/straps
      const isBlueGear = b > r + 18 && b >= g + 4;
      const isBrownGear = r > g + 6 && g > b + 4 && r < 185 && r - g < 58 && g - b < 68;
      if (isBlueGear || isBrownGear) {
        const shade = Math.min(1.55, Math.max(0.28, lum / 122));
        const blend = isBlueGear ? 0.92 : 0.78;
        d[i] = Math.min(255, Math.round(r * (1 - blend) + tr * shade * blend));
        d[i + 1] = Math.min(255, Math.round(g * (1 - blend) + tg * shade * blend));
        d[i + 2] = Math.min(255, Math.round(b * (1 - blend) + tb * shade * blend));
      }
    } else {
      // Captain mode: shift gold helmet + red cape/jacket while keeping white feathers, red comb near top, and orange feet
      const y = Math.floor(i / 4 / w);
      const isGoldHelmet = r > 155 && g > 110 && b < g - 25 && y < h * 0.52;
      const isRedCapeOrVest = r - g > 48 && r > 105 && b < 115 && y > h * 0.24 && sat > 45;
      if (isGoldHelmet || isRedCapeOrVest) {
        const shade = Math.min(1.5, Math.max(0.32, lum / 128));
        const blend = 0.88;
        d[i] = Math.min(255, Math.round(r * (1 - blend) + tr * shade * blend));
        d[i + 1] = Math.min(255, Math.round(g * (1 - blend) + tg * shade * blend));
        d[i + 2] = Math.min(255, Math.round(b * (1 - blend) + tb * shade * blend));
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}

export function recolorCutoutTier(
  base: StudioPuppetCutout,
  hexColor: string,
  mode: 'trooper' | 'captain'
): StudioPuppetCutout {
  const rgb = parseHexRgb(hexColor);
  return {
    fullCanvas: recolorCanvasTier(base.fullCanvas, rgb, mode),
    bodyCanvas: recolorCanvasTier(base.bodyCanvas, rgb, mode),
    footLCanvas: base.footLCanvas,
    footRCanvas: base.footRCanvas,
    footLNormX: base.footLNormX,
    footRNormX: base.footRNormX,
    ankleNormY: base.ankleNormY,
  };
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

let cachedPromise: Promise<ProcessedPlates> | null = null;

export function getProcessedUiPlates(): Promise<ProcessedPlates> {
  if (cachedPromise) return cachedPromise;
  cachedPromise = (async () => {
    try {
      const [blueImg, orangeImg, circleImg] = await Promise.all([
        loadImage(GAME_ART.blueButtonRaw),
        loadImage(GAME_ART.orangeButtonRaw),
        loadImage(GAME_ART.circleBadgeRaw),
      ]);
      return {
        blueButton: keyOutOuterBackground(blueImg, 36),
        orangeButton: keyOutOuterBackground(orangeImg, 36),
        circleBadge: keyOutOuterBackground(circleImg, 36),
      };
    } catch {
      return {
        blueButton: GAME_ART.blueButtonRaw,
        orangeButton: GAME_ART.orangeButtonRaw,
        circleBadge: GAME_ART.circleBadgeRaw,
      };
    }
  })();
  return cachedPromise;
}
