// Loads, cleans backgrounds, normalizes bounding boxes, detects eye coordinates,
// and samples weighted particle targets directly from the user-provided Iron Man
// and Black Panther mask PNG assets.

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
  eyeMaskCanvas?: HTMLCanvasElement; // glowing vibranium eyes shaped to transparent eye cutouts
  aspect: number; // width / height of tightly cropped mask
  leftEye: { nx: number; ny: number };
  rightEye: { nx: number; ny: number };
  eyeY: number;
  pixels: SampledPixel[];
}

export const IRON_MAN_IMAGE_URL = '/assets/aistudio/image_b93d5d74.png';
export const BLACK_PANTHER_IMAGE_URL = '/assets/aistudio/image_10bb0eb9.png';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

// Flood-fill outer white background removal for RGB images (preserves interior white/cyan eyes!)
function removeOuterWhiteBackground(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isBgColor = (idx: number) => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    // Bright neutral white/off-white background
    return minC > 224 && maxC - minC < 28;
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
        const lum = r * 0.299 + g * 0.587 + b * 0.114;
        if (lum > 185) {
          // Attenuate white halo seamlessly into obsidian void
          const fade = Math.max(0, Math.min(1, (245 - lum) / 60));
          data[idx + 3] = Math.round(data[idx + 3] * fade);
          data[idx] = Math.round(r * fade);
          data[idx + 1] = Math.round(g * fade);
          data[idx + 2] = Math.round(b * fade);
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

// Builds a glowing vibranium purple eye cutout canvas strictly for interior transparent eye holes
function buildInteriorEyeGlowCanvas(
  croppedCanvas: HTMLCanvasElement,
  kind: 'purple'
): { eyeCanvas: HTMLCanvasElement; leftEye: { nx: number; ny: number }; rightEye: { nx: number; ny: number }; eyePoints: SampledPixel[] } {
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
      leftEye: { nx: -0.22, ny: 0 },
      rightEye: { nx: 0.22, ny: 0 },
      eyePoints: [],
    };
  }

  const data = srcCtx.getImageData(0, 0, w, h).data;
  const outer = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const enqueueOuter = (x: number, y: number) => {
    const p = y * w + x;
    if (outer[p]) return;
    if (data[p * 4 + 3] < 40) {
      outer[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueueOuter(x, 0);
    enqueueOuter(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    enqueueOuter(0, y);
    enqueueOuter(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) enqueueOuter(x - 1, y);
    if (x < w - 1) enqueueOuter(x + 1, y);
    if (y > 0) enqueueOuter(x, y - 1);
    if (y < h - 1) enqueueOuter(x, y + 1);
  }

  // Interior transparent pixels = eye openings!
  const outImg = ectx.createImageData(w, h);
  const od = outImg.data;
  let lx = 0, ly = 0, lc = 0;
  let rx = 0, ry = 0, rc = 0;
  const eyePoints: SampledPixel[] = [];

  for (let y = Math.floor(h * 0.34); y < Math.floor(h * 0.64); y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (outer[p] === 0 && data[p * 4 + 3] < 160) {
        if (x < w * 0.5) {
          lx += x; ly += y; lc++;
        } else {
          rx += x; ry += y; rc++;
        }
        const idx = p * 4;
        if (kind === 'purple') {
          // Intense glowing vibranium violet core
          od[idx] = 196;
          od[idx + 1] = 175;
          od[idx + 2] = 255;
          od[idx + 3] = 255;
        }
        if (Math.random() < 0.16) {
          eyePoints.push({
            nx: (x - w / 2) / h,
            ny: (y - h / 2) / h,
            size: 1.5 + Math.random() * 1.4,
            color: Math.random() > 0.38 ? { r: 237, g: 233, b: 254 } : { r: 139, g: 92, b: 246 },
            isSpecial: true,
          });
        }
      }
    }
  }

  // Paint glowing eye base + bright center highlight inside eye cutout
  ectx.putImageData(outImg, 0, 0);

  const leftEye = lc > 0 ? { nx: (lx / lc - w / 2) / h, ny: (ly / lc - h / 2) / h } : { nx: -0.22, ny: 0 };
  const rightEye = rc > 0 ? { nx: (rx / rc - w / 2) / h, ny: (ry / rc - h / 2) / h } : { nx: 0.22, ny: 0 };

  return { eyeCanvas, leftEye, rightEye, eyePoints };
}

function samplePixelsFromCanvas(
  canvas: HTMLCanvasElement,
  maxPoints: number,
  mode: 'ironman' | 'panther',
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
          // Slightly enrich deep crimson armor particles against pitch obsidian
          color = { r: Math.min(255, Math.round(r * 1.25 + 24)), g: Math.round(g * 0.95), b: Math.round(b * 0.95) };
        }
      } else {
        // Black Panther: enrich obsidian shadow particles with vibranium purple (#8B5CF6 / #7C3AED)
        // while keeping the signature champagne-gold trim gleams bright and authentic!
        const isGoldTrim = r > 135 && g > 105 && r - b > 34;
        if (isGoldTrim) {
          weight = 0.92;
          color = { r: Math.min(255, Math.round(r * 1.08)), g: Math.min(255, Math.round(g * 1.04)), b: Math.round(b * 0.92) };
          isSpecial = true;
        } else if (lum > 0.35) {
          weight = 0.60;
          // Metallic silver-obsidian infused with subtle vibranium purple sheen
          color = {
            r: Math.min(255, Math.round(r * 0.62 + 139 * 0.44)),
            g: Math.min(255, Math.round(g * 0.55 + 92 * 0.40)),
            b: Math.min(255, Math.round(b * 0.72 + 246 * 0.52)),
          };
        } else {
          weight = 0.42;
          // Vibranium purple sand (#8B5CF6 / #7C3AED) forming the dark silhouette
          color = Math.random() > 0.45 ? { r: 139, g: 92, b: 246 } : { r: 124, g: 58, b: 237 };
        }
      }

      if (Math.random() > weight) continue;

      candidates.push({
        nx: (x - w / 2) / h,
        ny: (y - h / 2) / h,
        size: isSpecial ? 1.45 + Math.random() * 1.3 : 1.05 + Math.random() * 1.35,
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

let cachedAssetsPromise: Promise<{ ironMan: ProcessedMaskAsset; panther: ProcessedMaskAsset }> | null = null;

export function loadMaskAssets(maxPoints = 3600): Promise<{ ironMan: ProcessedMaskAsset; panther: ProcessedMaskAsset }> {
  if (cachedAssetsPromise) return cachedAssetsPromise;

  cachedAssetsPromise = (async () => {
    const [imImg, bpImg] = await Promise.all([
      loadImage(IRON_MAN_IMAGE_URL),
      loadImage(BLACK_PANTHER_IMAGE_URL),
    ]);

    // ─── Process Iron Man (remove outer white background, preserve glowing eyes) ───
    const imRaw = document.createElement('canvas');
    imRaw.width = imImg.naturalWidth || 512;
    imRaw.height = imImg.naturalHeight || 512;
    const imRawCtx = imRaw.getContext('2d')!;
    imRawCtx.drawImage(imImg, 0, 0);
    removeOuterWhiteBackground(imRawCtx, imRaw.width, imRaw.height);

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

    // ─── Process Black Panther (tightly crop RGBA, extract glowing purple eyes) ───
    const bpRaw = document.createElement('canvas');
    bpRaw.width = bpImg.naturalWidth || 700;
    bpRaw.height = bpImg.naturalHeight || 700;
    const bpRawCtx = bpRaw.getContext('2d')!;
    bpRawCtx.drawImage(bpImg, 0, 0);

    const bpBounds = getAlphaBounds(bpRawCtx, bpRaw.width, bpRaw.height);
    const bpCrop = document.createElement('canvas');
    bpCrop.width = bpBounds.w;
    bpCrop.height = bpBounds.h;
    bpCrop.getContext('2d')!.drawImage(
      bpRaw,
      bpBounds.x,
      bpBounds.y,
      bpBounds.w,
      bpBounds.h,
      0,
      0,
      bpBounds.w,
      bpBounds.h
    );

    const { eyeCanvas, leftEye: bpLeft, rightEye: bpRight, eyePoints } = buildInteriorEyeGlowCanvas(bpCrop, 'purple');
    const bpPixels = samplePixelsFromCanvas(bpCrop, maxPoints, 'panther', eyePoints);

    return {
      ironMan: {
        canvas: imCrop,
        aspect: imCrop.width / imCrop.height,
        leftEye: imEyes.leftEye,
        rightEye: imEyes.rightEye,
        eyeY: (imEyes.leftEye.ny + imEyes.rightEye.ny) * 0.5,
        pixels: imPixels,
      },
      panther: {
        canvas: bpCrop,
        eyeMaskCanvas: eyeCanvas,
        aspect: bpCrop.width / bpCrop.height,
        leftEye: bpLeft,
        rightEye: bpRight,
        eyeY: (bpLeft.ny + bpRight.ny) * 0.5,
        pixels: bpPixels,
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
    variant: 'ironman' | 'panther';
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
      aura.addColorStop(0, `rgba(124, 58, 237, ${0.36 * rimPower})`);
      aura.addColorStop(0.44, `rgba(139, 92, 246, ${0.16 * rimPower})`);
      aura.addColorStop(0.76, `rgba(201, 169, 97, ${0.06 * rimPower})`);
      aura.addColorStop(1, 'rgba(3, 3, 6, 0)');
    }
    ctx.fillStyle = aura;
    ctx.fillRect(cx - h * 1.1, cy - h * 1.0, h * 2.2, h * 2.0);
  }

  // 2. Luminous vibranium purple eyes peeking THROUGH the Black Panther's real transparent eye cutouts
  if (!isIM && asset.eyeMaskCanvas && eyePower > 0.01) {
    ctx.save();
    ctx.globalAlpha = eyePower * Math.max(0.25, alpha);
    // Soft violet outer bloom behind cutouts
    ctx.shadowColor = '#8B5CF6';
    ctx.shadowBlur = h * 0.14 * eyePower;
    ctx.drawImage(asset.eyeMaskCanvas, x, y, w, h);

    // Bright core pass
    ctx.shadowColor = '#C4B5FD';
    ctx.shadowBlur = h * 0.05 * eyePower;
    ctx.drawImage(asset.eyeMaskCanvas, x, y, w, h);
    ctx.restore();
  }

  // 3. Draw the actual crisp metallic mask PNG with silhouette rim-light shadow
  if (alpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = isIM
      ? `rgba(239, 68, 68, ${0.78 * rimPower})`
      : `rgba(139, 92, 246, ${0.88 * rimPower})`;
    ctx.shadowBlur = Math.max(12, h * 0.09);

    if (!isIM) {
      // Grade Black Panther slightly darker/high-contrast obsidian so the gold & purple pop
      ctx.filter = 'contrast(1.16) brightness(0.92)';
    } else {
      ctx.filter = 'contrast(1.12) saturate(1.12)';
    }
    ctx.drawImage(asset.canvas, x, y, w, h);
    ctx.filter = 'none';
    ctx.shadowBlur = 0;

    // 4. Sweeping diagonal specular metallic sheen clipped strictly to the mask pixels
    const sheenCanvas = getSheenScratchCanvas(asset, sheenPhase, isIM);
    if (sheenCanvas) {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = alpha * 0.65;
      ctx.drawImage(sheenCanvas, x, y, w, h);
    }

    ctx.restore();
  }

  // 5. Extra vibrant glowing eye bloom centered on each mask's real detected eye coordinates
  const eyeY = cy + asset.eyeY * h;
  const eyePositions = [cx + asset.leftEye.nx * h, cx + asset.rightEye.nx * h];

  if (eyePower > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const ex of eyePositions) {
      const er = h * (isIM ? 0.14 : 0.13) * eyePower;
      const g = ctx.createRadialGradient(ex, eyeY, 0, ex, eyeY, er);
      if (isIM) {
        g.addColorStop(0, `rgba(240, 249, 255, ${0.78 * eyePower})`);
        g.addColorStop(0.32, `rgba(56, 189, 248, ${0.42 * eyePower})`);
        g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else {
        g.addColorStop(0, `rgba(245, 243, 255, ${0.88 * eyePower})`);
        g.addColorStop(0.28, `rgba(139, 92, 246, ${0.58 * eyePower})`);
        g.addColorStop(0.65, `rgba(124, 58, 237, ${0.22 * eyePower})`);
        g.addColorStop(1, 'rgba(124, 58, 237, 0)');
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
      fg.addColorStop(0, 'rgba(124, 58, 237, 0)');
      fg.addColorStop(0.26, `rgba(124, 58, 237, ${0.36 * flarePower})`);
      fg.addColorStop(0.44, `rgba(167, 139, 250, ${0.86 * flarePower})`);
      fg.addColorStop(0.5, `rgba(245, 243, 255, ${0.98 * flarePower})`);
      fg.addColorStop(0.56, `rgba(167, 139, 250, ${0.86 * flarePower})`);
      fg.addColorStop(0.74, `rgba(201, 169, 97, ${0.28 * flarePower})`);
      fg.addColorStop(1, 'rgba(124, 58, 237, 0)');
    }

    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(cx, eyeY, streakW, streakH, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp hairline beam core
    const beam = ctx.createLinearGradient(cx - streakW * 1.15, eyeY, cx + streakW * 1.15, eyeY);
    beam.addColorStop(0, 'rgba(255, 255, 255, 0)');
    beam.addColorStop(0.43, isIM ? `rgba(186, 230, 253, ${0.65 * flarePower})` : `rgba(196, 181, 253, ${0.72 * flarePower})`);
    beam.addColorStop(0.5, `rgba(255, 255, 255, ${0.96 * flarePower})`);
    beam.addColorStop(0.57, isIM ? `rgba(254, 240, 138, ${0.65 * flarePower})` : `rgba(196, 181, 253, ${0.72 * flarePower})`);
    beam.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(cx - streakW * 1.15, eyeY - Math.max(0.8, h * 0.0022), streakW * 2.3, Math.max(1.6, h * 0.0044));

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
    g.addColorStop(0.42, 'rgba(139, 92, 246, 0.42)');
    g.addColorStop(0.5, 'rgba(237, 233, 254, 0.76)');
    g.addColorStop(0.58, 'rgba(201, 169, 97, 0.36)');
  }
  g.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, w, h);
  sctx.globalCompositeOperation = 'source-over';

  return scratchCanvas;
}
