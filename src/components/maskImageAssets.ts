// Loads, cleans backgrounds, normalizes bounding boxes, detects eye coordinates,
// and samples weighted particle targets directly from the user-provided Iron Man
// and Dr. Doom mask PNG assets.

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface SampledPixel {
  nx: number; // normalized offset from mask center (height = 1.0)
  ny: number;
  size: number;
  color: RGB;
  isSpecial: boolean;
}

export interface ProcessedMaskAsset {
  canvas: HTMLCanvasElement;
  eyeMaskCanvas?: HTMLCanvasElement; // glowing arcane eyes aligned to real eye sockets
  aspect: number; // width / height of tightly cropped mask
  leftEye: { nx: number; ny: number };
  rightEye: { nx: number; ny: number };
  eyeY: number;
  pixels: SampledPixel[];
}

export const IRON_MAN_IMAGE_URL = '/assets/aistudio/image_b93d5d74.png';
export const DOOM_IMAGE_URL = '/assets/aistudio/image_2fa923a6.png';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

// Flood-fill outer neutral background removal for RGB images (white or grey backdrops)
// while strictly preserving interior metallic silver armor and eye details.
function removeOuterBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  backdrop: 'white' | 'grey'
) {
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  // Sample corner pixel as reference for grey backdrop matching
  const refR = data[0];
  const refG = data[1];
  const refB = data[2];

  const isBgColor = (idx: number) => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);

    if (backdrop === 'white') {
      return minC > 224 && maxC - minC < 28;
    }

    // Neutral grey backdrop around #838383 (plus subtle JPEG/compression variance)
    const neutral = maxC - minC < 28;
    const nearRef =
      Math.abs(r - refR) < 46 &&
      Math.abs(g - refG) < 46 &&
      Math.abs(b - refB) < 46;
    return neutral && nearRef && minC > 72 && maxC < 188;
  };

  const enqueue = (x: number, y: number) => {
    const p = y * w + x;
    if (visited[p]) return;
    if (isBgColor(p * 4)) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueue(x, 0);
    enqueue(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    enqueue(0, y);
    enqueue(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    data[p * 4 + 3] = 0;

    if (x > 0) enqueue(x - 1, y);
    if (x < w - 1) enqueue(x + 1, y);
    if (y > 0) enqueue(x, y - 1);
    if (y < h - 1) enqueue(x, y + 1);
  }

  // Also strip isolated 2px outer border compression artifacts on grey-backdrop exports
  if (backdrop === 'grey') {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (x < 3 || x >= w - 3 || y < 3 || y >= h - 3) {
          data[(y * w + x) * 4 + 3] = 0;
        }
      }
    }
  }

  // Soft 1-pixel anti-alias de-fringe on border pixels touching transparent background
  const alphaCopy = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) alphaCopy[i] = data[i * 4 + 3];

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (alphaCopy[p] === 0) continue;
      const touchesBg =
        alphaCopy[p - 1] === 0 ||
        alphaCopy[p + 1] === 0 ||
        alphaCopy[p - w] === 0 ||
        alphaCopy[p + w] === 0;
      if (touchesBg) {
        const idx = p * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const lum = r * 0.299 + g * 0.587 + b * 0.114;

        if (backdrop === 'white' && lum > 185) {
          const fade = Math.max(0, Math.min(1, (245 - lum) / 60));
          data[idx + 3] = Math.round(data[idx + 3] * fade);
          data[idx] = Math.round(r * fade);
          data[idx + 1] = Math.round(g * fade);
          data[idx + 2] = Math.round(b * fade);
        } else if (backdrop === 'grey' && maxC - minC < 26 && lum > 75 && lum < 175) {
          data[idx + 3] = Math.round(data[idx + 3] * 0.28);
          data[idx] = Math.round(r * 0.35);
          data[idx + 1] = Math.round(g * 0.35);
          data[idx + 2] = Math.round(b * 0.35);
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

// Finds tight opaque bounding box
function getAlphaBounds(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const data = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (minX >= maxX || minY >= maxY) {
    return { x: 0, y: 0, w, h };
  }
  const pad = 4;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad);
  maxY = Math.min(h - 1, maxY + pad);
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

// Detects Dr. Doom's recessed warm sclera/amber eyes inside the silver faceplate eye sockets
// and creates an emerald-green arcane glow overlay aligned strictly to those eye slits.
function buildDoomEyeGlowCanvas(croppedCanvas: HTMLCanvasElement): {
  eyeCanvas: HTMLCanvasElement;
  leftEye: { nx: number; ny: number };
  rightEye: { nx: number; ny: number };
  eyePoints: SampledPixel[];
} {
  const w = croppedCanvas.width;
  const h = croppedCanvas.height;
  const srcCtx = croppedCanvas.getContext('2d');
  const eyeCanvas = document.createElement('canvas');
  eyeCanvas.width = w;
  eyeCanvas.height = h;
  const ectx = eyeCanvas.getContext('2d');

  if (!srcCtx || !ectx) {
    return {
      eyeCanvas,
      leftEye: { nx: -0.09, ny: -0.04 },
      rightEye: { nx: 0.09, ny: -0.04 },
      eyePoints: [],
    };
  }

  const data = srcCtx.getImageData(0, 0, w, h).data;
  const outImg = ectx.createImageData(w, h);
  const od = outImg.data;

  let lx = 0, ly = 0, lc = 0;
  let rx = 0, ry = 0, rc = 0;
  const eyePoints: SampledPixel[] = [];

  const yMin = Math.floor(h * 0.34);
  const yMax = Math.floor(h * 0.56);
  const xMin = Math.floor(w * 0.25);
  const xMax = Math.floor(w * 0.75);

  for (let y = yMin; y < yMax; y++) {
    for (let x = xMin; x < xMax; x++) {
      const idx = (y * w + x) * 4;
      if (data[idx + 3] < 140) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      // Warm eye-white / amber iris pixels inside Doom's recessed sockets (distinct from neutral silver)
      const isEyeSlit = r > 115 && r - b > 16 && g > 68 && r - g < 62;
      if (!isEyeSlit) continue;

      if (x < w * 0.5) {
        lx += x; ly += y; lc++;
      } else {
        rx += x; ry += y; rc++;
      }

      // Luminous arcane emerald-white eye glow
      od[idx] = 167;
      od[idx + 1] = 243;
      od[idx + 2] = 208;
      od[idx + 3] = 235;

      if (Math.random() < 0.28) {
        eyePoints.push({
          nx: (x - w / 2) / h,
          ny: (y - h / 2) / h,
          size: 1.5 + Math.random() * 1.4,
          color: Math.random() > 0.35 ? { r: 134, g: 239, b: 172 } : { r: 34, g: 197, b: 94 },
          isSpecial: true,
        });
      }
    }
  }

  ectx.putImageData(outImg, 0, 0);

  const leftEye =
    lc > 20
      ? { nx: (lx / lc - w / 2) / h, ny: (ly / lc - h / 2) / h }
      : { nx: -0.09, ny: -0.045 };
  const rightEye =
    rc > 20
      ? { nx: (rx / rc - w / 2) / h, ny: (ry / rc - h / 2) / h }
      : { nx: 0.09, ny: -0.045 };

  return { eyeCanvas, leftEye, rightEye, eyePoints };
}

function samplePixelsFromCanvas(
  canvas: HTMLCanvasElement,
  maxPoints: number,
  mode: 'ironman' | 'doom',
  extraPoints: SampledPixel[] = []
): SampledPixel[] {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return extraPoints;

  const data = ctx.getImageData(0, 0, w, h).data;
  const step = Math.max(2, Math.floor(Math.min(w, h) / 145));
  const candidates: SampledPixel[] = [...extraPoints];

  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const idx = (y * w + x) * 4;
      const a = data[idx + 3];
      if (a < 50) continue;

      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;

      let weight = 0.28 + lum * 0.52;
      let color: RGB = { r, g, b };
      let isSpecial = false;

      if (mode === 'ironman') {
        const isEye = b > 205 && g > 195 && r > 155 && y > h * 0.44 && y < h * 0.66;
        const isGold = r > 145 && g > 105 && b < 130;
        if (isEye) {
          weight = 0.96;
          color = { r: Math.min(255, r + 15), g: Math.min(255, g + 10), b: 255 };
          isSpecial = true;
        } else if (isGold) {
          weight = 0.62;
          color = { r: Math.min(255, r + 18), g: Math.min(255, g + 12), b: Math.max(30, b) };
        } else {
          weight = 0.54;
          color = {
            r: Math.min(255, Math.round(r * 1.25 + 24)),
            g: Math.round(g * 0.95),
            b: Math.round(b * 0.95),
          };
        }
      } else {
        // Dr. Doom: vivid emerald-green hood + bright brushed silver faceplate + dark cloak edge glow
        const isGreenHood = g > r + 12 && g > b + 14;
        const isSilverPlate = lum > 0.34 && Math.max(r, g, b) - Math.min(r, g, b) < 32;

        if (isGreenHood) {
          weight = 0.84;
          color = {
            r: Math.round(r * 0.85),
            g: Math.min(255, Math.round(g * 1.26 + 24)),
            b: Math.round(b * 0.95 + 14),
          };
          isSpecial = true;
        } else if (isSilverPlate) {
          weight = 0.72;
          color = {
            r: Math.min(255, Math.round(r * 1.05 + 14)),
            g: Math.min(255, Math.round(g * 1.08 + 18)),
            b: Math.min(255, Math.round(b * 1.05 + 14)),
          };
        } else {
          weight = 0.38;
          // Deep arcane emerald sparks delineating the dark interior hood shadow
          color = Math.random() > 0.45 ? { r: 34, g: 197, b: 94 } : { r: 22, g: 163, b: 74 };
        }
      }

      if (Math.random() > weight) continue;

      candidates.push({
        nx: (x - w / 2) / h,
        ny: (y - h / 2) / h,
        size: isSpecial ? 1.4 + Math.random() * 1.3 : 1.05 + Math.random() * 1.3,
        color,
        isSpecial,
      });
    }
  }

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  return candidates.slice(0, maxPoints);
}

// Detects bright white-cyan eyes in tightly cropped Iron Man mask
function detectIronManEyes(canvas: HTMLCanvasElement) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { leftEye: { nx: -0.17, ny: 0.06 }, rightEye: { nx: 0.17, ny: 0.06 } };
  }
  const data = ctx.getImageData(0, 0, w, h).data;
  let lx = 0, ly = 0, lc = 0;
  let rx = 0, ry = 0, rc = 0;

  for (let y = Math.floor(h * 0.42); y < Math.floor(h * 0.66); y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (data[idx + 3] < 200) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      if (b > 218 && g > 208 && r > 165 && b - r > 4) {
        if (x < w * 0.5) {
          lx += x; ly += y; lc++;
        } else {
          rx += x; ry += y; rc++;
        }
      }
    }
  }

  return {
    leftEye: lc > 0 ? { nx: (lx / lc - w / 2) / h, ny: (ly / lc - h / 2) / h } : { nx: -0.17, ny: 0.06 },
    rightEye: rc > 0 ? { nx: (rx / rc - w / 2) / h, ny: (ry / rc - h / 2) / h } : { nx: 0.17, ny: 0.06 },
  };
}

let cachedAssetsPromise: Promise<{ ironMan: ProcessedMaskAsset; doom: ProcessedMaskAsset }> | null = null;

export function loadMaskAssets(
  maxPoints = 3600
): Promise<{ ironMan: ProcessedMaskAsset; doom: ProcessedMaskAsset }> {
  if (cachedAssetsPromise) return cachedAssetsPromise;

  cachedAssetsPromise = (async () => {
    const [imImg, doomImg] = await Promise.all([
      loadImage(IRON_MAN_IMAGE_URL),
      loadImage(DOOM_IMAGE_URL),
    ]);

    // ─── Process Iron Man (remove outer white background, preserve glowing eyes) ───
    const imRaw = document.createElement('canvas');
    imRaw.width = imImg.naturalWidth || 512;
    imRaw.height = imImg.naturalHeight || 512;
    const imRawCtx = imRaw.getContext('2d')!;
    imRawCtx.drawImage(imImg, 0, 0);
    removeOuterBackground(imRawCtx, imRaw.width, imRaw.height, 'white');

    const imBounds = getAlphaBounds(imRawCtx, imRaw.width, imRaw.height);
    const imCrop = document.createElement('canvas');
    imCrop.width = imBounds.w;
    imCrop.height = imBounds.h;
    imCrop.getContext('2d')!.drawImage(
      imRaw,
      imBounds.x,
      imBounds.y,
      imBounds.w,
      imBounds.h,
      0,
      0,
      imBounds.w,
      imBounds.h
    );

    const imEyes = detectIronManEyes(imCrop);
    const imPixels = samplePixelsFromCanvas(imCrop, maxPoints, 'ironman');

    // ─── Process Dr. Doom (remove outer grey background, extract glowing emerald eye slits) ───
    const doomRaw = document.createElement('canvas');
    doomRaw.width = doomImg.naturalWidth || 736;
    doomRaw.height = doomImg.naturalHeight || 1099;
    const doomRawCtx = doomRaw.getContext('2d')!;
    doomRawCtx.drawImage(doomImg, 0, 0);
    removeOuterBackground(doomRawCtx, doomRaw.width, doomRaw.height, 'grey');

    const doomBounds = getAlphaBounds(doomRawCtx, doomRaw.width, doomRaw.height);
    const doomCrop = document.createElement('canvas');
    doomCrop.width = doomBounds.w;
    doomCrop.height = doomBounds.h;
    doomCrop.getContext('2d')!.drawImage(
      doomRaw,
      doomBounds.x,
      doomBounds.y,
      doomBounds.w,
      doomBounds.h,
      0,
      0,
      doomBounds.w,
      doomBounds.h
    );

    const { eyeCanvas, leftEye: doomLeft, rightEye: doomRight, eyePoints } = buildDoomEyeGlowCanvas(doomCrop);
    const doomPixels = samplePixelsFromCanvas(doomCrop, maxPoints, 'doom', eyePoints);

    return {
      ironMan: {
        canvas: imCrop,
        aspect: imCrop.width / imCrop.height,
        leftEye: imEyes.leftEye,
        rightEye: imEyes.rightEye,
        eyeY: (imEyes.leftEye.ny + imEyes.rightEye.ny) * 0.5,
        pixels: imPixels,
      },
      doom: {
        canvas: doomCrop,
        eyeMaskCanvas: eyeCanvas,
        aspect: doomCrop.width / doomCrop.height,
        leftEye: doomLeft,
        rightEye: doomRight,
        eyeY: (doomLeft.ny + doomRight.ny) * 0.5,
        pixels: doomPixels,
      },
    };
  })().catch((err) => {
    cachedAssetsPromise = null;
    throw err;
  });

  return cachedAssetsPromise;
}

// Draws a processed mask image with dramatic rim glow, diagonal specular sheen,
// glowing eye emission, and horizontal anamorphic lens flare strictly matching its silhouette.
export function renderProcessedMask(
  ctx: CanvasRenderingContext2D,
  asset: ProcessedMaskAsset,
  opts: {
    cx: number;
    cy: number;
    height: number;
    alpha: number;
    eyePower: number;
    rimPower: number;
    flarePower: number;
    sheenPhase: number;
    variant: 'ironman' | 'doom';
  }
) {
  const { cx, cy, height: h, alpha, eyePower, rimPower, flarePower, sheenPhase, variant } = opts;
  if (alpha <= 0.005 && eyePower <= 0.005 && rimPower <= 0.005) return;

  const w = h * asset.aspect;
  const x = cx - w * 0.5;
  const y = cy - h * 0.5;

  const isIM = variant === 'ironman';

  ctx.save();

  // 1. Atmospheric rim backglow
  if (rimPower > 0.01) {
    const aura = ctx.createRadialGradient(cx, cy - h * 0.04, h * 0.08, cx, cy, h * 0.85);
    if (isIM) {
      aura.addColorStop(0, `rgba(220, 38, 38, ${0.34 * rimPower})`);
      aura.addColorStop(0.42, `rgba(245, 197, 66, ${0.15 * rimPower})`);
      aura.addColorStop(1, 'rgba(3, 3, 6, 0)');
    } else {
      aura.addColorStop(0, `rgba(22, 163, 74, ${0.38 * rimPower})`);
      aura.addColorStop(0.44, `rgba(74, 222, 128, ${0.18 * rimPower})`);
      aura.addColorStop(0.76, `rgba(201, 169, 97, ${0.07 * rimPower})`);
      aura.addColorStop(1, 'rgba(3, 3, 6, 0)');
    }
    ctx.fillStyle = aura;
    ctx.fillRect(cx - h * 1.1, cy - h * 1.0, h * 2.2, h * 2.0);
  }

  // 2. Draw the crisp metallic mask PNG with silhouette rim-light shadow
  if (alpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = isIM
      ? `rgba(239, 68, 68, ${0.78 * rimPower})`
      : `rgba(34, 197, 94, ${0.88 * rimPower})`;
    ctx.shadowBlur = Math.max(12, h * 0.09);

    if (!isIM) {
      ctx.filter = 'contrast(1.12) saturate(1.16)';
    } else {
      ctx.filter = 'contrast(1.12) saturate(1.12)';
    }
    ctx.drawImage(asset.canvas, x, y, w, h);
    ctx.filter = 'none';
    ctx.shadowBlur = 0;

    // 3. Sweeping diagonal specular metallic sheen clipped strictly to the mask pixels
    const sheenCanvas = getSheenScratchCanvas(asset, sheenPhase, isIM);
    if (sheenCanvas) {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = alpha * 0.62;
      ctx.drawImage(sheenCanvas, x, y, w, h);
    }

    ctx.restore();
  }

  // 4. Luminous arcane emerald eye slits overlaid inside Dr. Doom's recessed sockets
  if (!isIM && asset.eyeMaskCanvas && eyePower > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(1, eyePower * 0.92) * Math.max(0.25, alpha);
    ctx.shadowColor = '#22C55E';
    ctx.shadowBlur = h * 0.09 * eyePower;
    ctx.drawImage(asset.eyeMaskCanvas, x, y, w, h);

    ctx.shadowColor = '#86EFAC';
    ctx.shadowBlur = h * 0.03 * eyePower;
    ctx.drawImage(asset.eyeMaskCanvas, x, y, w, h);
    ctx.restore();
  }

  // 5. Extra vibrant glowing eye bloom centered on each mask's real detected eye coordinates
  const eyeY = cy + asset.eyeY * h;
  const eyePositions = [cx + asset.leftEye.nx * h, cx + asset.rightEye.nx * h];

  if (eyePower > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const ex of eyePositions) {
      const er = h * (isIM ? 0.14 : 0.105) * eyePower;
      const g = ctx.createRadialGradient(ex, eyeY, 0, ex, eyeY, er);
      if (isIM) {
        g.addColorStop(0, `rgba(240, 249, 255, ${0.78 * eyePower})`);
        g.addColorStop(0.32, `rgba(56, 189, 248, ${0.42 * eyePower})`);
        g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else {
        g.addColorStop(0, `rgba(240, 253, 244, ${0.86 * eyePower})`);
        g.addColorStop(0.30, `rgba(74, 222, 128, ${0.58 * eyePower})`);
        g.addColorStop(0.66, `rgba(22, 163, 74, ${0.22 * eyePower})`);
        g.addColorStop(1, 'rgba(22, 163, 74, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ex, eyeY, er, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 6. Horizontal Anamorphic Lens Flare slicing right across the real eye line
  if (flarePower > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    const streakW = h * (0.95 + flarePower * 0.9);
    const streakH = Math.max(3, h * 0.019 * flarePower);
    const fg = ctx.createLinearGradient(cx - streakW, eyeY, cx + streakW, eyeY);
    if (isIM) {
      fg.addColorStop(0, 'rgba(239, 68, 68, 0)');
      fg.addColorStop(0.25, `rgba(239, 68, 68, ${0.32 * flarePower})`);
      fg.addColorStop(0.42, `rgba(250, 204, 21, ${0.68 * flarePower})`);
      fg.addColorStop(0.5, `rgba(240, 249, 255, ${0.96 * flarePower})`);
      fg.addColorStop(0.58, `rgba(125, 211, 252, ${0.78 * flarePower})`);
      fg.addColorStop(0.75, `rgba(220, 38, 38, ${0.30 * flarePower})`);
      fg.addColorStop(1, 'rgba(239, 68, 68, 0)');
    } else {
      fg.addColorStop(0, 'rgba(22, 163, 74, 0)');
      fg.addColorStop(0.26, `rgba(22, 163, 74, ${0.38 * flarePower})`);
      fg.addColorStop(0.44, `rgba(74, 222, 128, ${0.86 * flarePower})`);
      fg.addColorStop(0.5, `rgba(240, 253, 244, ${0.98 * flarePower})`);
      fg.addColorStop(0.56, `rgba(74, 222, 128, ${0.86 * flarePower})`);
      fg.addColorStop(0.74, `rgba(201, 169, 97, ${0.28 * flarePower})`);
      fg.addColorStop(1, 'rgba(22, 163, 74, 0)');
    }

    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(cx, eyeY, streakW, streakH, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp hairline beam core
    const beam = ctx.createLinearGradient(cx - streakW * 1.15, eyeY, cx + streakW * 1.15, eyeY);
    beam.addColorStop(0, 'rgba(255, 255, 255, 0)');
    beam.addColorStop(
      0.43,
      isIM ? `rgba(186, 230, 253, ${0.65 * flarePower})` : `rgba(134, 239, 172, ${0.75 * flarePower})`
    );
    beam.addColorStop(0.5, `rgba(255, 255, 255, ${0.96 * flarePower})`);
    beam.addColorStop(
      0.57,
      isIM ? `rgba(254, 240, 138, ${0.65 * flarePower})` : `rgba(134, 239, 172, ${0.75 * flarePower})`
    );
    beam.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(
      cx - streakW * 1.15,
      eyeY - Math.max(0.8, h * 0.0022),
      streakW * 2.3,
      Math.max(1.6, h * 0.0044)
    );

    ctx.restore();
  }

  ctx.restore();
}

// Reused scratch canvas for crisp alpha-clipped diagonal light sweep across each mask
let scratchCanvas: HTMLCanvasElement | null = null;
function getSheenScratchCanvas(
  asset: ProcessedMaskAsset,
  sheenPhase: number,
  isIM: boolean
): HTMLCanvasElement | null {
  if (sheenPhase < -1.15 || sheenPhase > 1.15) return null;
  if (!scratchCanvas) scratchCanvas = document.createElement('canvas');
  const w = asset.canvas.width;
  const h = asset.canvas.height;
  if (scratchCanvas.width !== w || scratchCanvas.height !== h) {
    scratchCanvas.width = w;
    scratchCanvas.height = h;
  }
  const sctx = scratchCanvas.getContext('2d');
  if (!sctx) return null;

  sctx.clearRect(0, 0, w, h);
  sctx.globalCompositeOperation = 'source-over';
  sctx.drawImage(asset.canvas, 0, 0);

  sctx.globalCompositeOperation = 'source-in';
  const sx = w * 0.5 + sheenPhase * w * 0.95;
  const g = sctx.createLinearGradient(sx - w * 0.25, 0, sx + w * 0.25, h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  if (isIM) {
    g.addColorStop(0.42, 'rgba(251, 191, 36, 0.35)');
    g.addColorStop(0.5, 'rgba(255, 251, 235, 0.72)');
    g.addColorStop(0.58, 'rgba(239, 68, 68, 0.30)');
  } else {
    g.addColorStop(0.42, 'rgba(74, 222, 128, 0.40)');
    g.addColorStop(0.5, 'rgba(240, 253, 244, 0.78)');
    g.addColorStop(0.58, 'rgba(201, 169, 97, 0.34)');
  }
  g.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, w, h);
  sctx.globalCompositeOperation = 'source-over';

  return scratchCanvas;
}
