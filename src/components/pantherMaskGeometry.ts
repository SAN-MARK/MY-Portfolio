// Symmetrical procedural geometry & high-precision canvas renderer
// for the sleek metallic Black Panther mask intro graphic.

export type Point = [number, number];

export interface Facet {
  points: Point[];
  tone: number; // 0 (deepest obsidian) to 1 (brightest specular titanium)
  purpleTint?: number; // 0..1 vibranium sheen
  goldEdge?: boolean;
  rimHighlight?: boolean;
}

export interface GoldTriangle {
  points: Point[];
  alpha?: number;
  strokeWidth?: number;
  filled?: boolean;
}

// Mirror a right-side polygon across x = 0 for exact symmetry.
function mirrorX(pts: Point[]): Point[] {
  return pts.map(([x, y]) => [-x, y]);
}

function bilateralFacets(rightSide: Facet[]): Facet[] {
  const all: Facet[] = [];
  for (const f of rightSide) {
    all.push(f);
    all.push({
      ...f,
      points: mirrorX(f.points),
      // Subtle directional studio key light bias for 3D sculptural depth
      tone: Math.max(0.03, Math.min(1, f.tone * 0.78)),
    });
  }
  return all;
}

// Master outer silhouette (clockwise from crown center)
export const MASK_SILHOUETTE_RIGHT: Point[] = [
  [0.0, -0.68],
  [0.18, -0.65],
  [0.31, -0.59],
  [0.57, -0.94], // ear tip
  [0.63, -0.62],
  [0.62, -0.37],
  [0.67, -0.14], // temple flare
  [0.68, 0.08],  // cheekbone peak
  [0.63, 0.28],
  [0.54, 0.48],
  [0.42, 0.66],
  [0.24, 0.83],
  [0.09, 0.91],
  [0.0, 0.93],
];

// Fierce angular feline eye polygon (right side)
export const EYE_RIGHT: Point[] = [
  [0.13, -0.02],
  [0.27, -0.12],
  [0.48, -0.17],
  [0.36, -0.05],
  [0.21, -0.01],
];

// Inner glowing pupil/slit core
export const EYE_CORE_RIGHT: Point[] = [
  [0.17, -0.035],
  [0.28, -0.105],
  [0.44, -0.148],
  [0.34, -0.06],
  [0.23, -0.025],
];

// Center symmetric structural facets
const CENTER_FACETS: Facet[] = [
  // Crown apex diamond
  {
    points: [
      [0.0, -0.68],
      [0.16, -0.56],
      [0.0, -0.43],
      [-0.16, -0.56],
    ],
    tone: 0.44,
    purpleTint: 0.5,
    goldEdge: true,
    rimHighlight: true,
  },
  // Forehead keystone shield
  {
    points: [
      [0.0, -0.43],
      [0.19, -0.34],
      [0.14, -0.10],
      [0.0, -0.04],
      [-0.14, -0.10],
      [-0.19, -0.34],
    ],
    tone: 0.26,
    purpleTint: 0.4,
    goldEdge: true,
  },
  // Nose bridge center plate
  {
    points: [
      [0.0, -0.04],
      [0.09, 0.04],
      [0.08, 0.30],
      [0.0, 0.42],
      [-0.08, 0.30],
      [-0.09, 0.04],
    ],
    tone: 0.52,
    purpleTint: 0.55,
    rimHighlight: true,
  },
  // Nose tip bevel
  {
    points: [
      [0.0, 0.42],
      [0.12, 0.35],
      [0.16, 0.46],
      [0.0, 0.55],
      [-0.16, 0.46],
      [-0.12, 0.35],
    ],
    tone: 0.16,
    purpleTint: 0.25,
  },
  // Upper muzzle center wedge
  {
    points: [
      [0.0, 0.55],
      [0.17, 0.49],
      [0.14, 0.65],
      [0.0, 0.72],
      [-0.14, 0.65],
      [-0.17, 0.49],
    ],
    tone: 0.32,
    purpleTint: 0.35,
  },
  // Chin armor diamond
  {
    points: [
      [0.0, 0.72],
      [0.17, 0.68],
      [0.11, 0.87],
      [0.0, 0.93],
      [-0.11, 0.87],
      [-0.17, 0.68],
    ],
    tone: 0.48,
    purpleTint: 0.45,
    goldEdge: true,
    rimHighlight: true,
  },
];

// Bilateral sculpted plates (right half — auto-mirrored)
const RIGHT_SIDE_FACETS: Facet[] = [
  // Outer ear armored blade
  {
    points: [
      [0.31, -0.59],
      [0.57, -0.94],
      [0.63, -0.62],
      [0.48, -0.45],
    ],
    tone: 0.48,
    purpleTint: 0.65,
    rimHighlight: true,
  },
  // Inner ear dark concave bevel
  {
    points: [
      [0.31, -0.59],
      [0.52, -0.84],
      [0.46, -0.49],
      [0.29, -0.46],
    ],
    tone: 0.11,
    purpleTint: 0.45,
  },
  // Ear base connector plate
  {
    points: [
      [0.48, -0.45],
      [0.63, -0.62],
      [0.62, -0.37],
      [0.44, -0.29],
    ],
    tone: 0.32,
    purpleTint: 0.5,
  },
  // Upper crown sweep
  {
    points: [
      [0.0, -0.68],
      [0.31, -0.59],
      [0.29, -0.46],
      [0.16, -0.56],
    ],
    tone: 0.6,
    purpleTint: 0.7,
    rimHighlight: true,
  },
  // Upper temple plate
  {
    points: [
      [0.16, -0.56],
      [0.29, -0.46],
      [0.44, -0.29],
      [0.19, -0.34],
    ],
    tone: 0.36,
    purpleTint: 0.45,
    goldEdge: true,
  },
  // Angry sculpted brow ridge
  {
    points: [
      [0.19, -0.34],
      [0.44, -0.29],
      [0.62, -0.37],
      [0.52, -0.20],
      [0.25, -0.15],
      [0.14, -0.10],
    ],
    tone: 0.64,
    purpleTint: 0.6,
    rimHighlight: true,
  },
  // Outer temple flank
  {
    points: [
      [0.44, -0.29],
      [0.62, -0.37],
      [0.67, -0.14],
      [0.52, -0.20],
    ],
    tone: 0.24,
    purpleTint: 0.5,
  },
  // Recessed eye socket upper shadow
  {
    points: [
      [0.14, -0.10],
      [0.25, -0.15],
      [0.52, -0.20],
      [0.48, -0.17],
      [0.27, -0.12],
      [0.13, -0.02],
    ],
    tone: 0.06,
    purpleTint: 0.85,
  },
  // Recessed eye socket outer corner
  {
    points: [
      [0.52, -0.20],
      [0.67, -0.14],
      [0.68, 0.08],
      [0.46, 0.04],
      [0.48, -0.17],
    ],
    tone: 0.22,
    purpleTint: 0.55,
  },
  // Under-eye razor crest
  {
    points: [
      [0.13, -0.02],
      [0.21, -0.01],
      [0.36, -0.05],
      [0.48, -0.17],
      [0.46, 0.04],
      [0.17, 0.14],
      [0.09, 0.04],
    ],
    tone: 0.34,
    purpleTint: 0.52,
    goldEdge: true,
  },
  // High cheekbone main titanium blade
  {
    points: [
      [0.17, 0.14],
      [0.46, 0.04],
      [0.68, 0.08],
      [0.63, 0.28],
      [0.37, 0.29],
    ],
    tone: 0.58,
    purpleTint: 0.65,
    rimHighlight: true,
  },
  // Nose side wall
  {
    points: [
      [0.09, 0.04],
      [0.17, 0.14],
      [0.18, 0.32],
      [0.12, 0.35],
      [0.08, 0.30],
    ],
    tone: 0.18,
    purpleTint: 0.35,
  },
  // Inner cheek facet
  {
    points: [
      [0.17, 0.14],
      [0.37, 0.29],
      [0.34, 0.48],
      [0.17, 0.49],
      [0.16, 0.46],
      [0.12, 0.35],
      [0.18, 0.32],
    ],
    tone: 0.27,
    purpleTint: 0.4,
  },
  // Lower cheek sweep
  {
    points: [
      [0.37, 0.29],
      [0.63, 0.28],
      [0.54, 0.48],
      [0.34, 0.48],
    ],
    tone: 0.19,
    purpleTint: 0.45,
    goldEdge: true,
  },
  // Jawline flank plate
  {
    points: [
      [0.34, 0.48],
      [0.54, 0.48],
      [0.42, 0.66],
      [0.24, 0.64],
    ],
    tone: 0.42,
    purpleTint: 0.5,
    rimHighlight: true,
  },
  // Muzzle side armor
  {
    points: [
      [0.17, 0.49],
      [0.34, 0.48],
      [0.24, 0.64],
      [0.14, 0.65],
    ],
    tone: 0.14,
    purpleTint: 0.3,
  },
  // Chin side blade
  {
    points: [
      [0.14, 0.65],
      [0.24, 0.64],
      [0.42, 0.66],
      [0.24, 0.83],
      [0.11, 0.87],
      [0.17, 0.68],
    ],
    tone: 0.30,
    purpleTint: 0.42,
    goldEdge: true,
  },
];

export const ALL_FACETS: Facet[] = [
  ...CENTER_FACETS,
  ...bilateralFacets(RIGHT_SIDE_FACETS),
];

// Subtle gold Wakandan geometric triangular filigree patterns
const GOLD_TRIANGLES_RIGHT: GoldTriangle[] = [
  // Crown central nested chevrons
  { points: [[0, -0.60], [0.09, -0.52], [-0.09, -0.52]], alpha: 0.85, strokeWidth: 1.4 },
  { points: [[0, -0.50], [0.06, -0.45], [-0.06, -0.45]], alpha: 0.65, strokeWidth: 1.1 },
  // Forehead keystone triangle stack
  { points: [[0, -0.37], [0.10, -0.25], [-0.10, -0.25]], alpha: 0.72, strokeWidth: 1.2 },
  { points: [[0, -0.14], [0.075, -0.22], [-0.075, -0.22]], alpha: 0.6, strokeWidth: 1.0 },
  // Brow sacred geometric triangles
  { points: [[0.20, -0.47], [0.30, -0.41], [0.22, -0.37]], alpha: 0.68, strokeWidth: 1.1 },
  { points: [[0.29, -0.40], [0.39, -0.33], [0.28, -0.32]], alpha: 0.52, strokeWidth: 1.0 },
  // Cheekbone filigree weave triangles
  { points: [[0.25, 0.17], [0.36, 0.13], [0.34, 0.24]], alpha: 0.78, strokeWidth: 1.2 },
  { points: [[0.38, 0.12], [0.51, 0.10], [0.46, 0.22]], alpha: 0.68, strokeWidth: 1.1 },
  { points: [[0.53, 0.11], [0.62, 0.14], [0.56, 0.23]], alpha: 0.55, strokeWidth: 1.0 },
  // Secondary inverted cheek accent
  { points: [[0.36, 0.25], [0.46, 0.23], [0.40, 0.16]], alpha: 0.45, strokeWidth: 0.9, filled: true },
  // Lower jaw triangular crest
  { points: [[0.37, 0.50], [0.48, 0.50], [0.41, 0.60]], alpha: 0.72, strokeWidth: 1.1 },
  { points: [[0.26, 0.51], [0.35, 0.51], [0.30, 0.60]], alpha: 0.55, strokeWidth: 1.0 },
  // Chin apex sacred triangle
  { points: [[0, 0.77], [0.08, 0.85], [-0.08, 0.85]], alpha: 0.85, strokeWidth: 1.2, filled: true },
  // Ear etched triangle notch
  { points: [[0.43, -0.60], [0.52, -0.76], [0.52, -0.56]], alpha: 0.62, strokeWidth: 1.0 },
];

export const ALL_GOLD_TRIANGLES: GoldTriangle[] = GOLD_TRIANGLES_RIGHT.flatMap((t) => {
  const isSymmetric = Math.abs(t.points.reduce((acc, p) => acc + p[0], 0)) < 0.001;
  if (isSymmetric) return [t];
  return [t, { ...t, points: mirrorX(t.points) }];
});

// Subtle vibranium necklace teeth motif beneath the chin (geometric gold-violet accents)
export const COLLAR_CHEVRONS: Point[][] = Array.from({ length: 9 }, (_, i) => {
  const idx = i - 4;
  const cx = idx * 0.145;
  const arcY = 0.96 - Math.abs(idx) * 0.032 + Math.pow(Math.abs(idx), 1.65) * 0.004;
  const tilt = idx * 0.055;
  const w = 0.042 - Math.abs(idx) * 0.003;
  const h = 0.12 - Math.abs(idx) * 0.012;
  return [
    [cx - w, arcY - tilt],
    [cx + w, arcY + tilt],
    [cx + tilt * 0.6, arcY + h],
  ];
});

export function getFullSilhouette(): Point[] {
  const right = MASK_SILHOUETTE_RIGHT;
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

export interface RenderMaskOptions {
  cx: number;
  cy: number;
  scale: number;
  maskAlpha: number;    // 0..1 overall metallic surface reveal
  eyePower: number;     // 0..1 glowing purple eye intensity
  goldPower: number;    // 0..1 gold Wakandan pattern intensity
  rimPower: number;     // 0..1 dramatic rim light glow
  flarePower: number;   // 0..1 horizontal anamorphic lens flare
  sheenPhase: number;   // -1..1 diagonal light sweep across armor
}

export function renderPantherMask(ctx: CanvasRenderingContext2D, opts: RenderMaskOptions) {
  const { cx, cy, scale: s, maskAlpha, eyePower, goldPower, rimPower, flarePower, sheenPhase } = opts;

  if (maskAlpha <= 0.001 && eyePower <= 0.001 && rimPower <= 0.001) return;

  ctx.save();

  const fullSilhouette = getFullSilhouette();

  // 1. Deep obsidian ambient aura behind mask
  if (rimPower > 0.01) {
    const aura = ctx.createRadialGradient(cx, cy - s * 0.05, s * 0.12, cx, cy, s * 1.15);
    aura.addColorStop(0, `rgba(124, 58, 237, ${0.26 * rimPower})`);
    aura.addColorStop(0.45, `rgba(139, 92, 246, ${0.11 * rimPower})`);
    aura.addColorStop(0.75, `rgba(201, 169, 97, ${0.03 * rimPower})`);
    aura.addColorStop(1, 'rgba(3, 3, 6, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(cx - s * 1.5, cy - s * 1.4, s * 3.0, s * 2.8);
  }

  // 2. Base obsidian silhouette drop shadow & crisp metallic shell
  if (maskAlpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = maskAlpha;

    // Dramatic rim glow behind full contour
    ctx.shadowColor = `rgba(139, 92, 246, ${0.85 * rimPower})`;
    ctx.shadowBlur = Math.max(12, s * 0.16);
    tracePoly(ctx, fullSilhouette, cx, cy, s);
    ctx.fillStyle = '#07060b';
    ctx.fill();
    ctx.shadowBlur = 0;

    // Sculpted faceted metallic titanium armor plates
    for (const f of ALL_FACETS) {
      const xs = f.points.map((p) => p[0]);
      const ys = f.points.map((p) => p[1]);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);

      const grad = ctx.createLinearGradient(
        cx + minX * s,
        cy + minY * s,
        cx + maxX * s,
        cy + maxY * s
      );

      const t = f.tone;
      const p = f.purpleTint ?? 0.45;
      const r1 = Math.round(10 + t * (48 + p * 34));
      const g1 = Math.round(9 + t * (40 + p * 18));
      const b1 = Math.round(16 + t * (74 + p * 68));

      const r2 = Math.round(5 + t * (16 + p * 14));
      const g2 = Math.round(5 + t * (13 + p * 8));
      const b2 = Math.round(9 + t * (28 + p * 26));

      grad.addColorStop(0, `rgb(${r1}, ${g1}, ${b1})`);
      grad.addColorStop(1, `rgb(${r2}, ${g2}, ${b2})`);

      tracePoly(ctx, f.points, cx, cy, s);
      ctx.fillStyle = grad;
      ctx.fill();

      // Razor bevel panel seam
      ctx.strokeStyle = f.rimHighlight
        ? `rgba(167, 139, 250, ${0.28 + rimPower * 0.34})`
        : 'rgba(139, 92, 246, 0.14)';
      ctx.lineWidth = Math.max(0.7, s * 0.0042);
      ctx.stroke();

      // Micro-gold edge accent on key armor seams
      if (f.goldEdge && goldPower > 0.01) {
        ctx.strokeStyle = `rgba(201, 169, 97, ${0.38 * goldPower})`;
        ctx.lineWidth = Math.max(0.6, s * 0.0032);
        ctx.stroke();
      }
    }

    // 3. Sweeping cinematic metallic rim specular sheen clipped to mask silhouette
    ctx.save();
    tracePoly(ctx, fullSilhouette, cx, cy, s);
    ctx.clip();

    const sheenX = cx + sheenPhase * s * 1.45;
    const sheenGrad = ctx.createLinearGradient(
      sheenX - s * 0.42,
      cy - s * 0.85,
      sheenX + s * 0.42,
      cy + s * 0.85
    );
    sheenGrad.addColorStop(0, 'rgba(139, 92, 246, 0)');
    sheenGrad.addColorStop(0.42, 'rgba(139, 92, 246, 0.14)');
    sheenGrad.addColorStop(0.5, 'rgba(233, 213, 255, 0.32)');
    sheenGrad.addColorStop(0.58, 'rgba(201, 169, 97, 0.16)');
    sheenGrad.addColorStop(1, 'rgba(124, 58, 237, 0)');
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(cx - s, cy - s * 1.1, s * 2, s * 2.2);
    ctx.restore();

    // 4. Outer dramatic rim lighting contour
    tracePoly(ctx, fullSilhouette, cx, cy, s);
    const rimGrad = ctx.createLinearGradient(cx - s * 0.7, cy - s * 0.9, cx + s * 0.7, cy + s * 0.9);
    rimGrad.addColorStop(0, `rgba(196, 181, 253, ${0.95 * rimPower})`);
    rimGrad.addColorStop(0.28, `rgba(139, 92, 246, ${0.72 * rimPower})`);
    rimGrad.addColorStop(0.5, `rgba(201, 169, 97, ${0.55 * rimPower})`);
    rimGrad.addColorStop(0.75, `rgba(124, 58, 237, ${0.75 * rimPower})`);
    rimGrad.addColorStop(1, `rgba(167, 139, 250, ${0.9 * rimPower})`);
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = Math.max(1.2, s * 0.0085);
    ctx.stroke();

    ctx.restore();
  }

  // 5. Subtle gold Wakandan geometric triangular patterns
  if (goldPower > 0.01) {
    ctx.save();
    ctx.globalAlpha = goldPower;
    for (const tri of ALL_GOLD_TRIANGLES) {
      tracePoly(ctx, tri.points, cx, cy, s);
      if (tri.filled) {
        ctx.fillStyle = `rgba(201, 169, 97, ${(tri.alpha ?? 0.6) * 0.24})`;
        ctx.fill();
      }
      ctx.strokeStyle = `rgba(229, 199, 123, ${tri.alpha ?? 0.75})`;
      ctx.lineWidth = Math.max(0.75, (tri.strokeWidth ?? 1) * (s / 240));
      ctx.shadowColor = 'rgba(201, 169, 97, 0.55)';
      ctx.shadowBlur = s * 0.025;
      ctx.stroke();
    }

    // Subtle geometric necklace teeth below chin
    for (const chevron of COLLAR_CHEVRONS) {
      tracePoly(ctx, chevron, cx, cy, s);
      const g = ctx.createLinearGradient(cx, cy + s * 0.88, cx, cy + s * 1.1);
      g.addColorStop(0, 'rgba(201, 169, 97, 0.75)');
      g.addColorStop(1, 'rgba(139, 92, 246, 0.55)');
      ctx.fillStyle = 'rgba(14, 12, 24, 0.88)';
      ctx.fill();
      ctx.strokeStyle = g;
      ctx.lineWidth = Math.max(0.8, s * 0.0045);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. Glowing Vibranium Purple Eyes
  if (eyePower > 0.01) {
    const eyes = [
      { outer: EYE_RIGHT, core: EYE_CORE_RIGHT, sign: 1 },
      { outer: mirrorX(EYE_RIGHT), core: mirrorX(EYE_CORE_RIGHT), sign: -1 },
    ];

    ctx.save();
    for (const eye of eyes) {
      // Soft outer bloom
      tracePoly(ctx, eye.outer, cx, cy, s);
      ctx.shadowColor = '#8B5CF6';
      ctx.shadowBlur = s * 0.22 * eyePower;
      ctx.fillStyle = `rgba(124, 58, 237, ${0.9 * eyePower})`;
      ctx.fill();

      // Secondary intense violet halo
      ctx.shadowColor = '#A78BFA';
      ctx.shadowBlur = s * 0.09 * eyePower;
      ctx.fillStyle = `rgba(139, 92, 246, ${0.98 * eyePower})`;
      ctx.fill();

      // White-hot electric core slit
      tracePoly(ctx, eye.core, cx, cy, s);
      ctx.shadowColor = '#DDD6FE';
      ctx.shadowBlur = s * 0.05 * eyePower;
      ctx.fillStyle = `rgba(245, 243, 255, ${0.95 * eyePower})`;
      ctx.fill();
    }
    ctx.restore();
  }

  // 7. Dramatic Horizontal Anamorphic Lens Flare across the eye line
  if (flarePower > 0.01) {
    const eyeY = cy - s * 0.085;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // Wide anamorphic purple streak
    const streakW = s * (1.7 + flarePower * 1.45);
    const streakH = Math.max(4, s * 0.036 * flarePower);
    const flareGrad = ctx.createLinearGradient(cx - streakW, eyeY, cx + streakW, eyeY);
    flareGrad.addColorStop(0, 'rgba(124, 58, 237, 0)');
    flareGrad.addColorStop(0.28, `rgba(124, 58, 237, ${0.32 * flarePower})`);
    flareGrad.addColorStop(0.45, `rgba(167, 139, 250, ${0.85 * flarePower})`);
    flareGrad.addColorStop(0.5, `rgba(245, 243, 255, ${0.98 * flarePower})`);
    flareGrad.addColorStop(0.55, `rgba(167, 139, 250, ${0.85 * flarePower})`);
    flareGrad.addColorStop(0.72, `rgba(201, 169, 97, ${0.28 * flarePower})`);
    flareGrad.addColorStop(1, 'rgba(124, 58, 237, 0)');

    ctx.fillStyle = flareGrad;
    ctx.beginPath();
    ctx.ellipse(cx, eyeY, streakW, streakH, 0, 0, Math.PI * 2);
    ctx.fill();

    // Razor hairline central optical beam
    const thinGrad = ctx.createLinearGradient(cx - streakW * 1.15, eyeY, cx + streakW * 1.15, eyeY);
    thinGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    thinGrad.addColorStop(0.42, `rgba(196, 181, 253, ${0.65 * flarePower})`);
    thinGrad.addColorStop(0.5, `rgba(255, 255, 255, ${0.95 * flarePower})`);
    thinGrad.addColorStop(0.58, `rgba(196, 181, 253, ${0.65 * flarePower})`);
    thinGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = thinGrad;
    ctx.fillRect(cx - streakW * 1.15, eyeY - Math.max(0.8, s * 0.004), streakW * 2.3, Math.max(1.6, s * 0.008));

    // Twin eye starburst glints
    for (const sx of [-0.30, 0.30]) {
      const gx = cx + sx * s;
      const glint = ctx.createRadialGradient(gx, eyeY, 0, gx, eyeY, s * 0.24 * flarePower);
      glint.addColorStop(0, `rgba(245, 243, 255, ${0.85 * flarePower})`);
      glint.addColorStop(0.28, `rgba(139, 92, 246, ${0.42 * flarePower})`);
      glint.addColorStop(1, 'rgba(124, 58, 237, 0)');
      ctx.fillStyle = glint;
      ctx.beginPath();
      ctx.arc(gx, eyeY, s * 0.24 * flarePower, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  ctx.restore();
}

export interface TargetPoint {
  nx: number; // normalized offset from mask center (-1..1)
  ny: number;
  kind: 'purple' | 'violet' | 'gold' | 'eye';
  size: number;
}

// Rasterizes the mask onto an offscreen canvas and extracts crisp weighted coordinates
// so thousands of kinetic vibranium sand particles physically assemble the exact mask.
export function sampleMaskTargets(maxPoints = 3600): TargetPoint[] {
  const res = 260;
  const off = document.createElement('canvas');
  off.width = res;
  off.height = res;
  const octx = off.getContext('2d');
  if (!octx) return [];

  renderPantherMask(octx, {
    cx: res / 2,
    cy: res / 2 + res * 0.02,
    scale: res * 0.42,
    maskAlpha: 1,
    eyePower: 1,
    goldPower: 1,
    rimPower: 1,
    flarePower: 0,
    sheenPhase: 0,
  });

  const img = octx.getImageData(0, 0, res, res).data;
  const candidates: TargetPoint[] = [];

  for (let y = 0; y < res; y += 2) {
    for (let x = 0; x < res; x += 2) {
      const idx = (y * res + x) * 4;
      const r = img[idx];
      const g = img[idx + 1];
      const b = img[idx + 2];
      const a = img[idx + 3];
      if (a < 28) continue;

      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      const isEye = b > 200 && r > 175 && y > res * 0.36 && y < res * 0.56;
      const isGold = r > 155 && g > 125 && b < 145 && r - b > 35;

      // Sample densely on eyes, gold triangles, and bright metallic rim edges
      const weight = isEye ? 1.0 : isGold ? 0.92 : lum > 0.28 ? 0.56 : 0.18;
      if (Math.random() > weight) continue;

      candidates.push({
        nx: (x - res / 2) / (res * 0.42),
        ny: (y - (res / 2 + res * 0.02)) / (res * 0.42),
        kind: isEye ? 'eye' : isGold ? 'gold' : lum > 0.42 ? 'purple' : 'violet',
        size: isEye ? 1.6 + Math.random() * 1.4 : isGold ? 1.2 + Math.random() * 1.1 : 0.9 + Math.random() * 1.5,
      });
    }
  }

  // Shuffle deterministically-ish and cap to maxPoints
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  return candidates.slice(0, maxPoints);
}
