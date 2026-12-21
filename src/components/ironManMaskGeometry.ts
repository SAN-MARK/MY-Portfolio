// Symmetrical procedural geometry & high-precision canvas renderer
// for the metallic Iron Man Mark helmet (gold & crimson red).

import type { Point, TargetPoint } from './pantherMaskGeometry';

interface ArmorFacet {
  points: Point[];
  material: 'red' | 'gold' | 'dark' | 'vent';
  tone: number; // 0..1 shading value
  rimHighlight?: boolean;
  seamHighlight?: boolean;
}

function mirrorX(pts: Point[]): Point[] {
  return pts.map(([x, y]) => [-x, y]);
}

function bilateralArmor(rightSide: ArmorFacet[]): ArmorFacet[] {
  const all: ArmorFacet[] = [];
  for (const f of rightSide) {
    all.push(f);
    all.push({
      ...f,
      points: mirrorX(f.points),
      // Subtle studio directional key-light falloff on opposite side
      tone: Math.max(0.05, Math.min(1, f.tone * 0.80)),
    });
  }
  return all;
}

// Outer sleek metallic Mark helmet silhouette (clockwise from crown center)
export const IRONMAN_SILHOUETTE_RIGHT: Point[] = [
  [0.0, -0.85],
  [0.24, -0.82],
  [0.45, -0.71],
  [0.58, -0.50],
  [0.64, -0.24],
  [0.68, -0.06], // ear disc upper flare
  [0.68, 0.14],  // ear disc lower flare
  [0.63, 0.28],
  [0.56, 0.49],
  [0.42, 0.70],
  [0.23, 0.85],
  [0.08, 0.89],
  [0.0, 0.90],
];

// Iconic angular glowing Mark eye slits (right side)
export const IRONMAN_EYE_RIGHT: Point[] = [
  [0.11, -0.05],
  [0.10, -0.14],
  [0.41, -0.19],
  [0.43, -0.12],
  [0.26, -0.06],
];

export const IRONMAN_EYE_CORE_RIGHT: Point[] = [
  [0.135, -0.07],
  [0.13, -0.125],
  [0.385, -0.168],
  [0.398, -0.128],
  [0.255, -0.078],
];

// Center symmetric plates
const CENTER_ARMOR: ArmorFacet[] = [
  // Upper crown red crest
  {
    points: [
      [0.0, -0.85],
      [0.24, -0.82],
      [0.20, -0.58],
      [0.0, -0.53],
      [-0.20, -0.58],
      [-0.24, -0.82],
    ],
    material: 'red',
    tone: 0.72,
    rimHighlight: true,
    seamHighlight: true,
  },
  // Forehead central red notch diving into gold plate
  {
    points: [
      [0.0, -0.56],
      [0.11, -0.54],
      [0.08, -0.34],
      [0.0, -0.31],
      [-0.08, -0.34],
      [-0.11, -0.54],
    ],
    material: 'red',
    tone: 0.56,
    seamHighlight: true,
  },
  // Gold central brow keystone
  {
    points: [
      [0.0, -0.31],
      [0.08, -0.34],
      [0.16, -0.22],
      [0.10, -0.14],
      [0.0, -0.10],
      [-0.10, -0.14],
      [-0.16, -0.22],
      [-0.08, -0.34],
    ],
    material: 'gold',
    tone: 0.85,
    rimHighlight: true,
  },
  // Gold nose bridge
  {
    points: [
      [0.0, -0.10],
      [0.10, -0.14],
      [0.11, -0.05],
      [0.09, 0.24],
      [0.0, 0.31],
      [-0.09, 0.24],
      [-0.11, -0.05],
      [-0.10, -0.14],
    ],
    material: 'gold',
    tone: 0.90,
    seamHighlight: true,
  },
  // Upper gold lip bridge
  {
    points: [
      [0.0, 0.31],
      [0.09, 0.24],
      [0.24, 0.34],
      [0.21, 0.45],
      [0.0, 0.42],
      [-0.21, 0.45],
      [-0.24, 0.34],
      [-0.09, 0.24],
    ],
    material: 'gold',
    tone: 0.78,
  },
  // Dark recessed mouth grille slit
  {
    points: [
      [0.0, 0.42],
      [0.21, 0.45],
      [0.27, 0.50],
      [0.24, 0.54],
      [0.16, 0.50],
      [0.0, 0.47],
      [-0.16, 0.50],
      [-0.24, 0.54],
      [-0.27, 0.50],
      [-0.21, 0.45],
    ],
    material: 'vent',
    tone: 0.15,
  },
  // Gold lower chin shield
  {
    points: [
      [0.0, 0.47],
      [0.16, 0.50],
      [0.24, 0.54],
      [0.21, 0.69],
      [0.10, 0.76],
      [0.0, 0.77],
      [-0.10, 0.76],
      [-0.21, 0.69],
      [-0.24, 0.54],
      [-0.16, 0.50],
    ],
    material: 'gold',
    tone: 0.68,
    rimHighlight: true,
  },
  // Crimson bottom chin guard lip
  {
    points: [
      [0.0, 0.77],
      [0.10, 0.76],
      [0.21, 0.69],
      [0.23, 0.85],
      [0.08, 0.89],
      [0.0, 0.90],
      [-0.08, 0.89],
      [-0.23, 0.85],
      [-0.21, 0.69],
      [-0.10, 0.76],
    ],
    material: 'red',
    tone: 0.48,
    rimHighlight: true,
  },
];

// Right-side sculpted plates (automatically mirrored across x = 0)
const RIGHT_SIDE_ARMOR: ArmorFacet[] = [
  // Outer red dome sweep
  {
    points: [
      [0.24, -0.82],
      [0.45, -0.71],
      [0.58, -0.50],
      [0.41, -0.46],
      [0.20, -0.58],
    ],
    material: 'red',
    tone: 0.58,
    rimHighlight: true,
  },
  // Outer red temple wall
  {
    points: [
      [0.41, -0.46],
      [0.58, -0.50],
      [0.64, -0.24],
      [0.50, -0.18],
    ],
    material: 'red',
    tone: 0.36,
    seamHighlight: true,
  },
  // Ear hinge armor disc (dark metallic rim + crimson)
  {
    points: [
      [0.50, -0.18],
      [0.64, -0.24],
      [0.68, -0.06],
      [0.68, 0.14],
      [0.63, 0.28],
      [0.52, 0.14],
    ],
    material: 'dark',
    tone: 0.45,
    rimHighlight: true,
  },
  // Inner ear gold accent bar
  {
    points: [
      [0.56, -0.11],
      [0.64, -0.05],
      [0.64, 0.12],
      [0.56, 0.08],
    ],
    material: 'gold',
    tone: 0.65,
  },
  // Gold forehead upper wing
  {
    points: [
      [0.11, -0.54],
      [0.20, -0.58],
      [0.41, -0.46],
      [0.42, -0.27],
      [0.16, -0.22],
      [0.08, -0.34],
    ],
    material: 'gold',
    tone: 0.78,
    seamHighlight: true,
  },
  // Gold brow outer temple flange
  {
    points: [
      [0.41, -0.46],
      [0.50, -0.18],
      [0.45, -0.17],
      [0.42, -0.27],
    ],
    material: 'gold',
    tone: 0.56,
  },
  // Heavy angular angry brow shelf (gold)
  {
    points: [
      [0.10, -0.14],
      [0.16, -0.22],
      [0.42, -0.27],
      [0.45, -0.17],
      [0.41, -0.19],
    ],
    material: 'gold',
    tone: 0.94,
    rimHighlight: true,
  },
  // Eye socket shadow frame
  {
    points: [
      [0.10, -0.14],
      [0.41, -0.19],
      [0.45, -0.17],
      [0.43, -0.12],
      [0.26, -0.06],
      [0.11, -0.05],
    ],
    material: 'dark',
    tone: 0.12,
  },
  // Gold under-eye sculpted bezel
  {
    points: [
      [0.11, -0.05],
      [0.26, -0.06],
      [0.43, -0.12],
      [0.47, 0.04],
      [0.26, 0.12],
      [0.09, 0.24],
    ],
    material: 'gold',
    tone: 0.66,
    seamHighlight: true,
  },
  // Gold outer cheek main armor plate
  {
    points: [
      [0.43, -0.12],
      [0.50, -0.18],
      [0.52, 0.14],
      [0.46, 0.30],
      [0.34, 0.26],
      [0.47, 0.04],
    ],
    material: 'gold',
    tone: 0.54,
  },
  // Gold lower cheek sculpted blade
  {
    points: [
      [0.09, 0.24],
      [0.26, 0.12],
      [0.47, 0.04],
      [0.34, 0.26],
      [0.24, 0.34],
    ],
    material: 'gold',
    tone: 0.88,
    rimHighlight: true,
  },
  // Deep crimson cheek flank panel
  {
    points: [
      [0.52, 0.14],
      [0.63, 0.28],
      [0.56, 0.49],
      [0.43, 0.46],
      [0.46, 0.30],
    ],
    material: 'red',
    tone: 0.55,
    rimHighlight: true,
  },
  // Cheek diagonal shadow seam vent
  {
    points: [
      [0.24, 0.34],
      [0.34, 0.26],
      [0.46, 0.30],
      [0.43, 0.46],
      [0.27, 0.50],
      [0.21, 0.45],
    ],
    material: 'gold',
    tone: 0.46,
    seamHighlight: true,
  },
  // Crimson lower jawline sweep
  {
    points: [
      [0.43, 0.46],
      [0.56, 0.49],
      [0.42, 0.70],
      [0.23, 0.85],
      [0.21, 0.69],
      [0.24, 0.54],
      [0.27, 0.50],
    ],
    material: 'red',
    tone: 0.64,
    rimHighlight: true,
  },
  // Dark chin side recessed accent
  {
    points: [
      [0.27, 0.50],
      [0.38, 0.50],
      [0.34, 0.58],
      [0.24, 0.54],
    ],
    material: 'vent',
    tone: 0.22,
  },
];

export const ALL_IRONMAN_FACETS: ArmorFacet[] = [
  ...CENTER_ARMOR,
  ...bilateralArmor(RIGHT_SIDE_ARMOR),
];

export function getIronManSilhouette(): Point[] {
  const right = IRONMAN_SILHOUETTE_RIGHT;
  const left = mirrorX(right.slice(1, -1).reverse());
  return [...right, ...left];
}

function tracePoly(ctx: CanvasRenderingContext2D, pts: Point[], cx: number, cy: number, s: number) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const px = cx + x * s;
    const py = cy + y * s;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
}

function makeMaterialGradient(
  ctx: CanvasRenderingContext2D,
  f: ArmorFacet,
  cx: number,
  cy: number,
  s: number
) {
  const xs = f.points.map((p) => p[0]);
  const ys = f.points.map((p) => p[1]);
  const grad = ctx.createLinearGradient(
    cx + Math.min(...xs) * s,
    cy + Math.min(...ys) * s,
    cx + Math.max(...xs) * s,
    cy + Math.max(...ys) * s
  );
  const t = f.tone;

  if (f.material === 'gold') {
    // Rich brushed Mark gold titanium
    const r1 = Math.round(145 + t * 105);
    const g1 = Math.round(104 + t * 98);
    const b1 = Math.round(28 + t * 62);
    const r2 = Math.round(78 + t * 62);
    const g2 = Math.round(52 + t * 44);
    const b2 = Math.round(12 + t * 18);
    grad.addColorStop(0, `rgb(${r1}, ${g1}, ${b1})`);
    grad.addColorStop(1, `rgb(${r2}, ${g2}, ${b2})`);
  } else if (f.material === 'red') {
    // Deep metallic hot-rod crimson lacquer
    const r1 = Math.round(112 + t * 124);
    const g1 = Math.round(10 + t * 34);
    const b1 = Math.round(14 + t * 28);
    const r2 = Math.round(44 + t * 42);
    const g2 = Math.round(4 + t * 10);
    const b2 = Math.round(8 + t * 10);
    grad.addColorStop(0, `rgb(${r1}, ${g1}, ${b1})`);
    grad.addColorStop(1, `rgb(${r2}, ${g2}, ${b2})`);
  } else if (f.material === 'dark') {
    const v1 = Math.round(28 + t * 52);
    const v2 = Math.round(10 + t * 20);
    grad.addColorStop(0, `rgb(${v1 + 6}, ${v1}, ${v1 + 2})`);
    grad.addColorStop(1, `rgb(${v2}, ${v2 - 2}, ${v2 - 2})`);
  } else {
    grad.addColorStop(0, '#070607');
    grad.addColorStop(1, '#1A0B0B');
  }
  return grad;
}

export interface RenderIronManOptions {
  cx: number;
  cy: number;
  scale: number;
  maskAlpha: number;
  eyePower: number;
  rimPower: number;
  flarePower: number;
  sheenPhase: number;
}

export function renderIronManMask(ctx: CanvasRenderingContext2D, opts: RenderIronManOptions) {
  const { cx, cy, scale: s, maskAlpha, eyePower, rimPower, flarePower, sheenPhase } = opts;

  if (maskAlpha <= 0.001 && eyePower <= 0.001 && rimPower <= 0.001) return;

  ctx.save();
  const silhouette = getIronManSilhouette();

  // 1. Warm crimson & gold atmospheric backglow
  if (rimPower > 0.01) {
    const aura = ctx.createRadialGradient(cx, cy - s * 0.05, s * 0.14, cx, cy, s * 1.2);
    aura.addColorStop(0, `rgba(220, 38, 38, ${0.30 * rimPower})`);
    aura.addColorStop(0.42, `rgba(245, 197, 66, ${0.14 * rimPower})`);
    aura.addColorStop(0.75, `rgba(185, 28, 28, ${0.06 * rimPower})`);
    aura.addColorStop(1, 'rgba(3, 3, 6, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(cx - s * 1.5, cy - s * 1.4, s * 3.0, s * 2.8);
  }

  // 2. Sculpted metallic Mark armor plates
  if (maskAlpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = maskAlpha;

    ctx.shadowColor = `rgba(239, 68, 68, ${0.72 * rimPower})`;
    ctx.shadowBlur = Math.max(12, s * 0.16);
    tracePoly(ctx, silhouette, cx, cy, s);
    ctx.fillStyle = '#090606';
    ctx.fill();
    ctx.shadowBlur = 0;

    for (const f of ALL_IRONMAN_FACETS) {
      tracePoly(ctx, f.points, cx, cy, s);
      ctx.fillStyle = makeMaterialGradient(ctx, f, cx, cy, s);
      ctx.fill();

      // Precision armor panel seam lines
      if (f.seamHighlight) {
        ctx.strokeStyle =
          f.material === 'gold'
            ? `rgba(253, 230, 138, ${0.34 + rimPower * 0.25})`
            : `rgba(252, 165, 165, ${0.26 + rimPower * 0.22})`;
        ctx.lineWidth = Math.max(0.7, s * 0.0044);
      } else {
        ctx.strokeStyle = 'rgba(12, 6, 6, 0.55)';
        ctx.lineWidth = Math.max(0.65, s * 0.0035);
      }
      ctx.stroke();
    }

    // 3. Sweeping studio specular light reflection across faceplate
    ctx.save();
    tracePoly(ctx, silhouette, cx, cy, s);
    ctx.clip();

    const sheenX = cx + sheenPhase * s * 1.45;
    const sheenGrad = ctx.createLinearGradient(
      sheenX - s * 0.42,
      cy - s * 0.85,
      sheenX + s * 0.42,
      cy + s * 0.85
    );
    sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    sheenGrad.addColorStop(0.42, 'rgba(251, 191, 36, 0.20)');
    sheenGrad.addColorStop(0.5, 'rgba(255, 251, 235, 0.42)');
    sheenGrad.addColorStop(0.58, 'rgba(239, 68, 68, 0.20)');
    sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(cx - s, cy - s * 1.1, s * 2, s * 2.2);
    ctx.restore();

    // 4. Dramatic outer gold & crimson rim lighting
    tracePoly(ctx, silhouette, cx, cy, s);
    const rimGrad = ctx.createLinearGradient(cx - s * 0.72, cy - s * 0.88, cx + s * 0.72, cy + s * 0.88);
    rimGrad.addColorStop(0, `rgba(254, 240, 138, ${0.95 * rimPower})`);
    rimGrad.addColorStop(0.28, `rgba(239, 68, 68, ${0.85 * rimPower})`);
    rimGrad.addColorStop(0.52, `rgba(245, 197, 66, ${0.78 * rimPower})`);
    rimGrad.addColorStop(0.76, `rgba(220, 38, 38, ${0.82 * rimPower})`);
    rimGrad.addColorStop(1, `rgba(253, 224, 71, ${0.92 * rimPower})`);
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = Math.max(1.25, s * 0.0085);
    ctx.stroke();

    ctx.restore();
  }

  // 5. Glowing Arc-Reactor Cyan-White Eyes
  if (eyePower > 0.01) {
    const eyes = [
      { outer: IRONMAN_EYE_RIGHT, core: IRONMAN_EYE_CORE_RIGHT },
      { outer: mirrorX(IRONMAN_EYE_RIGHT), core: mirrorX(IRONMAN_EYE_CORE_RIGHT) },
    ];
    ctx.save();
    for (const eye of eyes) {
      tracePoly(ctx, eye.outer, cx, cy, s);
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = s * 0.24 * eyePower;
      ctx.fillStyle = `rgba(56, 189, 248, ${0.92 * eyePower})`;
      ctx.fill();

      ctx.shadowColor = '#BAE6FD';
      ctx.shadowBlur = s * 0.1 * eyePower;
      ctx.fillStyle = `rgba(186, 230, 253, ${0.98 * eyePower})`;
      ctx.fill();

      tracePoly(ctx, eye.core, cx, cy, s);
      ctx.shadowColor = '#FFFFFF';
      ctx.shadowBlur = s * 0.05 * eyePower;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.98 * eyePower})`;
      ctx.fill();
    }
    ctx.restore();
  }

  // 6. Horizontal Anamorphic Lens Flare (gold + cool arc-white core)
  if (flarePower > 0.01) {
    const eyeY = cy - s * 0.105;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    const streakW = s * (1.7 + flarePower * 1.45);
    const streakH = Math.max(4, s * 0.036 * flarePower);
    const flareGrad = ctx.createLinearGradient(cx - streakW, eyeY, cx + streakW, eyeY);
    flareGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
    flareGrad.addColorStop(0.24, `rgba(239, 68, 68, ${0.34 * flarePower})`);
    flareGrad.addColorStop(0.42, `rgba(250, 204, 21, ${0.72 * flarePower})`);
    flareGrad.addColorStop(0.5, `rgba(240, 249, 255, ${0.98 * flarePower})`);
    flareGrad.addColorStop(0.58, `rgba(125, 211, 252, ${0.80 * flarePower})`);
    flareGrad.addColorStop(0.76, `rgba(220, 38, 38, ${0.32 * flarePower})`);
    flareGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');

    ctx.fillStyle = flareGrad;
    ctx.beginPath();
    ctx.ellipse(cx, eyeY, streakW, streakH, 0, 0, Math.PI * 2);
    ctx.fill();

    // Razor central optical beam
    const beam = ctx.createLinearGradient(cx - streakW * 1.15, eyeY, cx + streakW * 1.15, eyeY);
    beam.addColorStop(0, 'rgba(255, 255, 255, 0)');
    beam.addColorStop(0.42, `rgba(186, 230, 253, ${0.65 * flarePower})`);
    beam.addColorStop(0.5, `rgba(255, 255, 255, ${0.98 * flarePower})`);
    beam.addColorStop(0.58, `rgba(254, 240, 138, ${0.72 * flarePower})`);
    beam.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(cx - streakW * 1.15, eyeY - Math.max(0.8, s * 0.004), streakW * 2.3, Math.max(1.6, s * 0.008));

    // Twin eye starburst glints
    for (const sx of [-0.265, 0.265]) {
      const gx = cx + sx * s;
      const glint = ctx.createRadialGradient(gx, eyeY, 0, gx, eyeY, s * 0.23 * flarePower);
      glint.addColorStop(0, `rgba(255, 255, 255, ${0.88 * flarePower})`);
      glint.addColorStop(0.28, `rgba(56, 189, 248, ${0.44 * flarePower})`);
      glint.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glint;
      ctx.beginPath();
      ctx.arc(gx, eyeY, s * 0.23 * flarePower, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  ctx.restore();
}

export interface IronManTargetPoint extends TargetPoint {
  hex: string;
}

// Rasterizes the Iron Man helmet onto an offscreen canvas and extracts weighted particle coordinates
// matching the brushed gold faceplate, deep crimson lacquer shell, and cyan-white glowing eyes.
export function sampleIronManTargets(maxPoints = 3600): IronManTargetPoint[] {
  const res = 260;
  const off = document.createElement('canvas');
  off.width = res;
  off.height = res;
  const octx = off.getContext('2d');
  if (!octx) return [];

  renderIronManMask(octx, {
    cx: res / 2,
    cy: res / 2 + res * 0.02,
    scale: res * 0.42,
    maskAlpha: 1,
    eyePower: 1,
    rimPower: 1,
    flarePower: 0,
    sheenPhase: 0,
  });

  const img = octx.getImageData(0, 0, res, res).data;
  const candidates: IronManTargetPoint[] = [];

  for (let y = 0; y < res; y += 2) {
    for (let x = 0; x < res; x += 2) {
      const idx = (y * res + x) * 4;
      const r = img[idx];
      const g = img[idx + 1];
      const b = img[idx + 2];
      const a = img[idx + 3];
      if (a < 28) continue;

      const isEye = b > 170 && g > 170 && y > res * 0.36 && y < res * 0.56;
      const isGold = r > 130 && g > 90 && b < 130 && r - g < 95;
      const isRed = r > 90 && g < 75 && b < 75;

      const weight = isEye ? 1.0 : isGold ? 0.68 : isRed ? 0.62 : 0.28;
      if (Math.random() > weight) continue;

      let hex = '#EF4444';
      let kind: TargetPoint['kind'] = 'violet';
      if (isEye) {
        hex = Math.random() > 0.45 ? '#E0F2FE' : '#38BDF8';
        kind = 'eye';
      } else if (isGold) {
        hex = Math.random() > 0.45 ? '#F5C542' : '#C9A961';
        kind = 'gold';
      } else if (isRed) {
        hex = Math.random() > 0.5 ? '#EF4444' : '#B91C1C';
        kind = 'purple';
      } else {
        hex = '#7F1D1D';
      }

      candidates.push({
        nx: (x - res / 2) / (res * 0.42),
        ny: (y - (res / 2 + res * 0.02)) / (res * 0.42),
        kind,
        size: isEye ? 1.5 + Math.random() * 1.4 : isGold ? 1.1 + Math.random() * 1.2 : 1.0 + Math.random() * 1.35,
        hex,
      });
    }
  }

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  return candidates.slice(0, maxPoints);
}
