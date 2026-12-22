import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import { PROFILE_DATA } from '../data/portfolioData';
import { loadMaskAssets, ProcessedMaskAsset } from './maskImageAssets';

interface RecapIntroProps {
  isOpen: boolean;
  onComplete: () => void;
}

const RECAP_DURATION_MS = 14000;
const HARD_CAP_MS = 14500;
const EXIT_DURATION_MS = 650;

interface BeatOverlay {
  id: string;
  startSec: number;
  endSec: number;
  eyebrow: string;
  headline: string;
  accent?: string;
  act: 1 | 2 | 3;
}

const BEATS: BeatOverlay[] = [
  {
    id: 'b1',
    startSec: 0.2,
    endSec: 2.4,
    eyebrow: 'ACT I — THE ORIGIN',
    headline: '2013 — WATCHED FROM AFAR',
    act: 1,
  },
  {
    id: 'b2',
    startSec: 2.4,
    endSec: 4.5,
    eyebrow: 'ACT I — THE ORIGIN',
    headline: '2020 — 2GB RAM. KINEMASTER.',
    act: 1,
  },
  {
    id: 'b3',
    startSec: 4.5,
    endSec: 6.4,
    eyebrow: 'ACT II — THE 2026 BUILD',
    headline: '2026 — ASUS TUF. AI STUDIO.',
    act: 2,
  },
  {
    id: 'b4',
    startSec: 6.4,
    endSec: 8.3,
    eyebrow: 'ACT II — THE 2026 BUILD',
    headline: '8 APPS • 3.7M TOKENS • 5 INTERNSHIPS',
    act: 2,
  },
  {
    id: 'b5',
    startSec: 8.3,
    endSec: 10.2,
    eyebrow: 'ACT II — THE 2026 BUILD',
    headline: 'TOP 40 / 50,000 — TATA TYSIC',
    act: 2,
  },
  {
    id: 'b6',
    startSec: 10.2,
    endSec: 12.1,
    eyebrow: 'ACT III — THE REVEAL',
    headline: 'RANK 5 • 7.1K+ LINKEDIN • 200K+ X REACH',
    act: 3,
  },
  {
    id: 'b7',
    startSec: 12.1,
    endSec: 14.5,
    eyebrow: '2026 RECAP',
    headline: 'SANJEEV M — IRON MAN WITHOUT BILLIONS',
    act: 3,
  },
];

const HOLO_CARDS = [
  { label: 'APPS BUILT', value: '8+', tone: 'gold' as const, x: -34, y: -22, delay: 4.7 },
  { label: 'TOKENS SHIPPED', value: '3.7M', tone: 'violet' as const, x: 34, y: -20, delay: 5.1 },
  { label: 'TATA TYSIC', value: 'TOP 40 / 50K', tone: 'gold' as const, x: -36, y: 12, delay: 6.0 },
  { label: 'LINKEDIN REACH', value: '7.1K+', tone: 'violet' as const, x: 36, y: 14, delay: 6.4 },
];

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  hue: 'gold' | 'violet' | 'white';
  phase: number;
  orbitR: number;
  orbitAngle: number;
  orbitSpeed: number;
}

function createSparks(count: number): SparkParticle[] {
  const arr: SparkParticle[] = [];
  for (let i = 0; i < count; i++) {
    const r = Math.random();
    arr.push({
      x: (Math.random() - 0.5) * 2,
      y: (Math.random() - 0.5) * 2,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -0.08 - Math.random() * 0.22,
      size: 0.9 + Math.random() * 2.1,
      hue: r < 0.56 ? 'gold' : r < 0.88 ? 'violet' : 'white',
      phase: Math.random() * Math.PI * 2,
      orbitR: 0.14 + Math.random() * 0.44,
      orbitAngle: Math.random() * Math.PI * 2,
      orbitSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.28 + Math.random() * 0.65),
    });
  }
  return arr;
}

function easeOutCubic(x: number) {
  return 1 - Math.pow(1 - x, 3);
}

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

function drawPhoneArcReactor(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  alpha: number,
  timeSec: number
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);

  const pw = 116 * scale;
  const ph = 216 * scale;
  const radius = 20 * scale;

  // Ambient obsidian/gold glow behind phone
  const halo = ctx.createRadialGradient(0, 0, pw * 0.12, 0, 0, ph * 1.1);
  halo.addColorStop(0, 'rgba(201, 169, 97, 0.34)');
  halo.addColorStop(0.45, 'rgba(139, 92, 246, 0.12)');
  halo.addColorStop(1, 'rgba(3, 3, 6, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(-ph, -ph, ph * 2, ph * 2);

  // Phone body outline
  ctx.beginPath();
  ctx.roundRect(-pw / 2, -ph / 2, pw, ph, radius);
  ctx.fillStyle = 'rgba(10, 11, 16, 0.92)';
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, 2 * scale);
  ctx.strokeStyle = 'rgba(201, 169, 97, 0.72)';
  ctx.stroke();

  // Inner screen
  const inset = 9 * scale;
  ctx.beginPath();
  ctx.roundRect(-pw / 2 + inset, -ph / 2 + inset * 1.3, pw - inset * 2, ph - inset * 2.6, radius * 0.65);
  ctx.fillStyle = 'rgba(16, 19, 26, 0.96)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(201, 169, 97, 0.25)';
  ctx.stroke();

  // Subtle hairline screen scanline
  const scanY = -ph * 0.36 + ((timeSec * 0.55) % 1) * (ph * 0.72);
  ctx.fillStyle = 'rgba(201, 169, 97, 0.14)';
  ctx.fillRect(-pw / 2 + inset, scanY, pw - inset * 2, 2 * scale);

  // Top speaker notch
  ctx.fillStyle = 'rgba(201, 169, 97, 0.4)';
  ctx.beginPath();
  ctx.roundRect(-18 * scale, -ph / 2 + 5.5 * scale, 36 * scale, 2.5 * scale, 2);
  ctx.fill();

  // Glowing Arc Reactor core inside phone
  const pulse = 0.88 + 0.12 * Math.sin(timeSec * 6.5);
  const arR = 28 * scale * pulse;

  const coreGlow = ctx.createRadialGradient(0, -4 * scale, 0, 0, -4 * scale, arR * 1.9);
  coreGlow.addColorStop(0, 'rgba(255, 248, 220, 0.95)');
  coreGlow.addColorStop(0.26, 'rgba(201, 169, 97, 0.72)');
  coreGlow.addColorStop(0.6, 'rgba(139, 92, 246, 0.22)');
  coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = coreGlow;
  ctx.beginPath();
  ctx.arc(0, -4 * scale, arR * 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Outer rotating segmented ring
  ctx.save();
  ctx.translate(0, -4 * scale);
  ctx.rotate(timeSec * 1.2);
  ctx.strokeStyle = 'rgba(201, 169, 97, 0.95)';
  ctx.lineWidth = Math.max(1.5, 2.2 * scale);
  ctx.setLineDash([7 * scale, 5 * scale]);
  ctx.beginPath();
  ctx.arc(0, 0, arR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Inner counter-rotating ring
  ctx.rotate(-timeSec * 2.4);
  ctx.strokeStyle = 'rgba(245, 243, 238, 0.88)';
  ctx.lineWidth = 1.2 * scale;
  ctx.beginPath();
  ctx.arc(0, 0, arR * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  // Bright center node
  ctx.fillStyle = '#FFFDF5';
  ctx.beginPath();
  ctx.arc(0, 0, arR * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle crisp "2GB RAM" telemetry readout on screen
  ctx.font = `600 ${Math.max(10, Math.round(11 * scale))}px Manrope, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(201, 169, 97, 0.92)';
  ctx.fillText('2GB RAM', 0, 56 * scale);
  ctx.font = `500 ${Math.max(8, Math.round(8.5 * scale))}px Manrope, sans-serif`;
  ctx.fillStyle = 'rgba(184, 181, 173, 0.65)';
  ctx.fillText('KINEMASTER • 2020', 0, 72 * scale);

  ctx.restore();
}

function drawLaptopWireframe(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  alpha: number,
  progress: number
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);

  const openE = easeOutCubic(clamp01(progress));
  const sw = 300 * scale;
  const sh = 186 * scale * (0.28 + 0.72 * openE);

  // Back ambient glow
  const glow = ctx.createRadialGradient(0, -sh * 0.15, sw * 0.1, 0, 0, sw * 0.9);
  glow.addColorStop(0, 'rgba(201, 169, 97, 0.32)');
  glow.addColorStop(0.5, 'rgba(139, 92, 246, 0.16)');
  glow.addColorStop(1, 'rgba(3, 3, 6, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-sw, -sw * 0.7, sw * 2, sw * 1.4);

  // Screen bezel
  const topY = -sh + 42 * scale;
  ctx.beginPath();
  ctx.roundRect(-sw / 2, topY, sw, sh, 10 * scale);
  ctx.fillStyle = 'rgba(12, 15, 22, 0.94)';
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, 2 * scale);
  ctx.strokeStyle = 'rgba(201, 169, 97, 0.85)';
  ctx.stroke();

  // Inner code & Figma grid ignition
  if (openE > 0.35) {
    const uiA = clamp01((openE - 0.35) / 0.5);
    ctx.save();
    ctx.globalAlpha = alpha * uiA;

    const pad = 14 * scale;
    const innerW = sw - pad * 2;
    const innerH = sh - pad * 2;
    const innerX = -innerW / 2;
    const innerY = topY + pad;

    // Left pane: code lines
    const codeW = innerW * 0.54;
    ctx.strokeStyle = 'rgba(201, 169, 97, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(innerX, innerY, codeW, innerH);

    const lines = [0.7, 0.52, 0.85, 0.4, 0.78, 0.62, 0.48, 0.72];
    lines.forEach((len, idx) => {
      const ly = innerY + (14 + idx * 17) * scale;
      if (ly > innerY + innerH - 8 * scale) return;
      ctx.fillStyle =
        idx % 3 === 0
          ? 'rgba(201, 169, 97, 0.8)'
          : idx % 3 === 1
          ? 'rgba(139, 92, 246, 0.75)'
          : 'rgba(245, 243, 238, 0.48)';
      ctx.fillRect(innerX + 10 * scale, ly, (codeW - 20 * scale) * len, 4.5 * scale);
    });

    // Right pane: Figma wireframe grid
    const fx = innerX + codeW + 8 * scale;
    const fw = innerW - codeW - 8 * scale;
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.45)';
    ctx.strokeRect(fx, innerY, fw, innerH);

    // Header bar
    ctx.fillStyle = 'rgba(201, 169, 97, 0.26)';
    ctx.fillRect(fx + 8 * scale, innerY + 8 * scale, fw - 16 * scale, 18 * scale);

    // Grid cards inside Figma frame
    const cardGap = 6 * scale;
    const cw = (fw - 16 * scale - cardGap) / 2;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(139, 92, 246, 0.2)' : 'rgba(201, 169, 97, 0.16)';
        ctx.strokeStyle = 'rgba(201, 169, 97, 0.32)';
        ctx.fillRect(
          fx + 8 * scale + c * (cw + cardGap),
          innerY + 34 * scale + r * (36 * scale + cardGap),
          cw,
          36 * scale
        );
        ctx.strokeRect(
          fx + 8 * scale + c * (cw + cardGap),
          innerY + 34 * scale + r * (36 * scale + cardGap),
          cw,
          36 * scale
        );
      }
    }

    ctx.restore();
  }

  // Laptop base perspective deck
  const baseY = 44 * scale;
  ctx.beginPath();
  ctx.moveTo(-sw / 2 - 4 * scale, baseY);
  ctx.lineTo(sw / 2 + 4 * scale, baseY);
  ctx.lineTo(sw / 2 + 34 * scale, baseY + 26 * scale);
  ctx.lineTo(-sw / 2 - 34 * scale, baseY + 26 * scale);
  ctx.closePath();
  ctx.fillStyle = 'rgba(16, 18, 24, 0.96)';
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, 1.8 * scale);
  ctx.strokeStyle = 'rgba(201, 169, 97, 0.72)';
  ctx.stroke();

  // Keyboard rim highlight
  ctx.fillStyle = 'rgba(139, 92, 246, 0.45)';
  ctx.fillRect(-sw * 0.36, baseY + 7 * scale, sw * 0.72, 2.5 * scale);

  ctx.font = `600 ${Math.max(10, Math.round(11 * scale))}px Manrope, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(245, 243, 238, 0.85)';
  ctx.fillText('ASUS TUF • AI STUDIO', 0, baseY + 50 * scale);

  ctx.restore();
}

function drawMontageVisuals(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  cy: number,
  timeSec: number,
  alpha: number
) {
  if (alpha <= 0.01) return;
  const p = clamp01((timeSec - 4.5) / 5.0);
  const scale = Math.min(w / 960, h / 640);

  ctx.save();
  ctx.globalAlpha = alpha;

  // Orbital holographic rings
  ctx.save();
  ctx.translate(cx, cy - 12 * scale);
  ctx.rotate(timeSec * 0.14);
  ctx.strokeStyle = 'rgba(201, 169, 97, 0.18)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.min(w * 0.38, 340 * scale), Math.min(h * 0.24, 150 * scale), 0.18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.rotate(-timeSec * 0.26);
  ctx.strokeStyle = 'rgba(139, 92, 246, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.min(w * 0.29, 250 * scale), Math.min(h * 0.19, 120 * scale), -0.22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Rising 200K+ Impressions Graph Curve in purple-gold light
  const gw = Math.min(w * 0.68, 560 * scale);
  const gh = Math.min(h * 0.26, 175 * scale);
  const gx = cx - gw / 2;
  const gy = cy + 68 * scale;

  // Subtle graph grid lines
  ctx.strokeStyle = 'rgba(201, 169, 97, 0.09)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const yy = gy - (i / 3) * gh;
    ctx.beginPath();
    ctx.moveTo(gx, yy);
    ctx.lineTo(gx + gw, yy);
    ctx.stroke();
  }

  const graphDrawP = easeOutCubic(clamp01((p - 0.18) / 0.72));
  const samples = 48;
  const maxIdx = Math.floor(samples * graphDrawP);

  if (maxIdx > 1) {
    const points: { x: number; y: number }[] = [];
    for (let i = 0; i <= maxIdx; i++) {
      const t = i / samples;
      // Exponential surge curve representing 200K+ organic reach
      const val = Math.pow(t, 2.15) * 0.92 + Math.sin(t * 14) * 0.025 * t;
      points.push({ x: gx + t * gw, y: gy - clamp01(val) * gh });
    }

    // Area fill under graph
    const areaGrad = ctx.createLinearGradient(gx, gy - gh, gx + gw, gy);
    areaGrad.addColorStop(0, 'rgba(139, 92, 246, 0.28)');
    areaGrad.addColorStop(0.55, 'rgba(201, 169, 97, 0.22)');
    areaGrad.addColorStop(1, 'rgba(3, 3, 6, 0)');
    ctx.fillStyle = areaGrad;
    ctx.beginPath();
    ctx.moveTo(points[0].x, gy);
    points.forEach((pt) => ctx.lineTo(pt.x, pt.y));
    ctx.lineTo(points[points.length - 1].x, gy);
    ctx.closePath();
    ctx.fill();

    // Glowing line stroke
    const lineGrad = ctx.createLinearGradient(gx, gy, gx + gw, gy - gh);
    lineGrad.addColorStop(0, '#8B5CF6');
    lineGrad.addColorStop(0.6, '#C9A961');
    lineGrad.addColorStop(1, '#FFF8E1');
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = Math.max(2, 2.8 * scale);
    ctx.shadowColor = '#C9A961';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Leading peak pulse dot
    const last = points[points.length - 1];
    const peakGlow = ctx.createRadialGradient(last.x, last.y, 0, last.x, last.y, 18 * scale);
    peakGlow.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
    peakGlow.addColorStop(0.4, 'rgba(201, 169, 97, 0.65)');
    peakGlow.addColorStop(1, 'rgba(201, 169, 97, 0)');
    ctx.fillStyle = peakGlow;
    ctx.beginPath();
    ctx.arc(last.x, last.y, 18 * scale, 0, Math.PI * 2);
    ctx.fill();

    if (graphDrawP > 0.3) {
      const k = Math.round(graphDrawP * 200);
      ctx.font = `700 ${Math.max(11, Math.round(13 * scale))}px Manrope, sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillStyle = '#F5F3EE';
      ctx.fillText(`${k}K+ IMPRESSIONS`, last.x, Math.max(gy - gh - 10 * scale, last.y - 14 * scale));
    }
  }

  // Minimal floating cinema ticket-stub silhouettes (left & right parallax)
  const drawTicket = (tx: number, ty: number, rot: number, label: string) => {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(rot);
    const tw = 96 * scale;
    const th = 42 * scale;
    ctx.fillStyle = 'rgba(18, 21, 28, 0.8)';
    ctx.strokeStyle = 'rgba(201, 169, 97, 0.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-tw / 2, -th / 2, tw, th, 4);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(tw * 0.24, -th / 2 + 4);
    ctx.lineTo(tw * 0.24, th / 2 - 4);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `600 ${Math.max(7, Math.round(8.5 * scale))}px Manrope, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(201, 169, 97, 0.88)';
    ctx.fillText(label, -tw / 2 + 9 * scale, 3 * scale);
    ctx.restore();
  };

  const drift = Math.sin(timeSec * 1.4) * 12 * scale;
  drawTicket(cx - gw * 0.56, cy - 115 * scale + drift, -0.18 + Math.sin(timeSec) * 0.04, 'MARVEL • 2026');
  drawTicket(cx + gw * 0.54, cy - 92 * scale - drift * 0.8, 0.14 - Math.cos(timeSec) * 0.04, 'TAMIL CINEMA');

  // Minimal geometric startup pitch trophy crest in center
  ctx.save();
  ctx.translate(cx, cy - 26 * scale - Math.sin(timeSec * 1.8) * 5 * scale);
  const trScale = scale * (0.9 + 0.15 * easeOutCubic(clamp01((p - 0.1) / 0.4)));
  ctx.strokeStyle = 'rgba(201, 169, 97, 0.65)';
  ctx.lineWidth = 1.6 * trScale;
  ctx.fillStyle = 'rgba(201, 169, 97, 0.08)';
  ctx.beginPath();
  ctx.moveTo(-22 * trScale, -22 * trScale);
  ctx.lineTo(22 * trScale, -22 * trScale);
  ctx.lineTo(14 * trScale, 4 * trScale);
  ctx.lineTo(0, 14 * trScale);
  ctx.lineTo(-14 * trScale, 4 * trScale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, 14 * trScale);
  ctx.lineTo(0, 26 * trScale);
  ctx.moveTo(-14 * trScale, 26 * trScale);
  ctx.lineTo(14 * trScale, 26 * trScale);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

export const RecapIntro: React.FC<RecapIntroProps> = ({ isOpen, onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const percentTextRef = useRef<HTMLSpanElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const maskAssetsRef = useRef<{ ironMan: ProcessedMaskAsset; panther: ProcessedMaskAsset } | null>(null);

  const [videoSrc, setVideoSrc] = useState<{ webm: boolean; mp4: boolean } | null>(null);
  const [useVideo, setUseVideo] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [portraitFailed, setPortraitFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [runId, setRunId] = useState(0);

  const finishedRef = useRef(false);
  const startTimeRef = useRef(0);
  const sparksRef = useRef<SparkParticle[]>(createSparks(115));

  const triggerExit = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    try {
      sessionStorage.setItem('recap_played', 'true');
    } catch {
      // Ignore storage failures in restricted contexts
    }
    setExiting(true);
    window.setTimeout(() => {
      setExiting(false);
      onComplete();
    }, EXIT_DURATION_MS);
  }, [onComplete]);

  // Respect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const listener = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', listener);
    return () => mq.removeEventListener?.('change', listener);
  }, []);

  // Preload uploaded mask assets for subtle Act III armor crest echoes
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    loadMaskAssets(1600)
      .then((assets) => {
        if (active) maskAssetsRef.current = assets;
      })
      .catch(() => {
        // Optional ambient crest; safe to skip if unavailable
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  // Probe optional real video files cleanly (checks video content-type so Vite SPA fallback never falsely matches)
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const check = async (url: string) => {
      try {
        const res = await fetch(url, { method: 'HEAD' });
        const ct = res.headers.get('content-type') || '';
        return res.ok && ct.startsWith('video/');
      } catch {
        return false;
      }
    };
    Promise.all([
      check('/videos/sanjeev-2026-recap.webm'),
      check('/videos/sanjeev-2026-recap.mp4'),
    ]).then(([webm, mp4]) => {
      if (cancelled) return;
      setVideoSrc({ webm, mp4 });
      setUseVideo(webm || mp4);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Escape key skips immediately
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') triggerExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, triggerExit]);

  // Lock body scroll while open
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  // Hard 14.5s safety timer
  useEffect(() => {
    if (!isOpen || reducedMotion) return;
    finishedRef.current = false;
    startTimeRef.current = performance.now();
    setElapsedSec(0);

    const safety = window.setTimeout(() => {
      triggerExit();
    }, HARD_CAP_MS);

    return () => window.clearTimeout(safety);
  }, [isOpen, reducedMotion, runId, triggerExit]);

  // Main 60fps canvas animation loop (runs when not playing external video)
  useEffect(() => {
    if (!isOpen || reducedMotion || useVideo) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastBeatSec = -1;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const loop = (now: number) => {
      const elapsedMs = Math.max(0, now - startTimeRef.current);
      const timeSec = elapsedMs / 1000;
      const pct = Math.min(100, Math.max(1, Math.round((elapsedMs / RECAP_DURATION_MS) * 100)));

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${Math.min(1, elapsedMs / RECAP_DURATION_MS)})`;
      }
      if (percentTextRef.current) {
        percentTextRef.current.textContent = `${String(pct).padStart(2, '0')}%`;
      }

      // Throttle React beat state updates to ~10Hz
      if (timeSec - lastBeatSec >= 0.09) {
        lastBeatSec = timeSec;
        setElapsedSec(timeSec);
      }

      const w = window.innerWidth;
      const h = window.innerHeight;
      const cx = w / 2;
      const cy = h * 0.48;
      const minDim = Math.min(w, h);
      const scale = Math.min(w / 960, h / 640);

      // 1. Deep obsidian base canvas
      ctx.fillStyle = '#030306';
      ctx.fillRect(0, 0, w, h);

      // 2. Act-reactive atmospheric spotlight
      const act2Mix = clamp01((timeSec - 4.0) / 1.0) * (1 - clamp01((timeSec - 9.0) / 1.0));
      const act3Mix = clamp01((timeSec - 9.1) / 0.9);
      const bgGlow = ctx.createRadialGradient(cx, cy, minDim * 0.04, cx, cy, minDim * 0.72);
      if (act3Mix > 0.2) {
        bgGlow.addColorStop(0, `rgba(201, 169, 97, ${0.22 * act3Mix})`);
        bgGlow.addColorStop(0.45, `rgba(139, 92, 246, ${0.1 * act3Mix})`);
        bgGlow.addColorStop(1, 'rgba(3, 3, 6, 0)');
      } else if (act2Mix > 0.2) {
        bgGlow.addColorStop(0, `rgba(139, 92, 246, ${0.18 * act2Mix})`);
        bgGlow.addColorStop(0.5, `rgba(201, 169, 97, ${0.1 * act2Mix})`);
        bgGlow.addColorStop(1, 'rgba(3, 3, 6, 0)');
      } else {
        bgGlow.addColorStop(0, 'rgba(201, 169, 97, 0.14)');
        bgGlow.addColorStop(0.5, 'rgba(15, 20, 25, 0.25)');
        bgGlow.addColorStop(1, 'rgba(3, 3, 6, 0)');
      }
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, w, h);

      // 3. Subtle architectural portfolio grid in Act III
      if (act3Mix > 0.02) {
        ctx.save();
        ctx.globalAlpha = act3Mix * 0.16;
        ctx.strokeStyle = '#C9A961';
        ctx.lineWidth = 0.8;
        const gridStep = Math.max(44, Math.round(minDim / 11));
        for (let x = cx % gridStep; x < w; x += gridStep) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let y = cy % gridStep; y < h; y += gridStep) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. Act I: Phone Arc Reactor (0–2.45s) → Laptop Ignition (2.15–4.85s)
      if (timeSec < 2.9) {
        const phoneIn = easeOutCubic(clamp01(timeSec / 0.55));
        const phoneOut = 1 - clamp01((timeSec - 2.15) / 0.55);
        const whipZoom = 1 + clamp01((timeSec - 2.15) / 0.55) * 0.55;
        drawPhoneArcReactor(ctx, cx, cy, scale * 1.15 * whipZoom, phoneIn * phoneOut, timeSec);
      }

      if (timeSec > 2.05 && timeSec < 5.05) {
        const laptopIn = easeOutCubic(clamp01((timeSec - 2.05) / 0.5));
        const laptopOut = 1 - clamp01((timeSec - 4.35) / 0.55);
        drawLaptopWireframe(
          ctx,
          cx,
          cy + 8 * scale,
          scale * 1.05,
          laptopIn * laptopOut,
          (timeSec - 2.15) / 1.45
        );
      }

      // 5. Act II: Build Montage & Rising 200K Graph (4.3–9.8s)
      if (timeSec > 4.2 && timeSec < 9.95) {
        const mIn = easeOutCubic(clamp01((timeSec - 4.2) / 0.5));
        const mOut = 1 - clamp01((timeSec - 9.2) / 0.55);
        drawMontageVisuals(ctx, w, h, cx, cy, timeSec, mIn * mOut);
      }

      // 6. Act III: Subtle mask crest echoes behind the portrait spotlight
      if (act3Mix > 0.05 && maskAssetsRef.current) {
        const mH = minDim * 0.62;
        ctx.save();
        ctx.globalAlpha = act3Mix * 0.14;
        const im = maskAssetsRef.current.ironMan;
        const bp = maskAssetsRef.current.panther;
        const imW = mH * im.aspect;
        const bpW = mH * bp.aspect;
        ctx.drawImage(im.canvas, cx - minDim * 0.34 - imW * 0.5, cy - mH * 0.52, imW, mH);
        ctx.drawImage(bp.canvas, cx + minDim * 0.34 - bpW * 0.5, cy - mH * 0.52, bpW, mH);
        ctx.restore();
      }

      // 7. Kinetic gold/violet sparks & embers across all acts
      const sparks = sparksRef.current;
      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i];
        const flicker = 0.55 + 0.45 * Math.sin(timeSec * 4.5 + sp.phase);
        let px: number;
        let py: number;

        if (timeSec < 4.5) {
          // Swirl outward from the glowing phone/laptop core
          const a = sp.orbitAngle + timeSec * sp.orbitSpeed;
          const r = sp.orbitR * minDim * (0.45 + 0.35 * clamp01(timeSec / 2.6));
          px = cx + Math.cos(a) * r;
          py = cy + Math.sin(a) * r * 0.68;
        } else if (timeSec < 9.5) {
          // Orbital holographic sparks
          const a = sp.orbitAngle + timeSec * sp.orbitSpeed * 1.15;
          const r = sp.orbitR * minDim * 0.92;
          px = cx + Math.cos(a) * r * 1.18;
          py = cy + Math.sin(a) * r * 0.56;
        } else {
          // Rising champagne-gold embers during Hero Reveal
          const rise = ((timeSec * 0.12 + sp.phase * 0.3) % 1);
          px = cx + sp.x * w * 0.55 + Math.sin(timeSec * 1.6 + sp.phase) * 18;
          py = h + 20 - rise * (h + 60);
        }

        const color =
          sp.hue === 'gold'
            ? `rgba(201, 169, 97, ${0.72 * flicker})`
            : sp.hue === 'violet'
            ? `rgba(139, 92, 246, ${0.58 * flicker})`
            : `rgba(245, 243, 238, ${0.65 * flicker})`;

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px, py, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // 8. Brief golden match-cut flash at Act boundaries (2.3s, 4.5s, 9.5s)
      const flashAt = (mark: number) => {
        const d = Math.abs(timeSec - mark);
        return d < 0.16 ? (1 - d / 0.16) * 0.24 : 0;
      };
      const flash = Math.max(flashAt(2.3), flashAt(4.5), flashAt(9.5));
      if (flash > 0.005) {
        ctx.fillStyle = `rgba(245, 224, 163, ${flash})`;
        ctx.fillRect(0, 0, w, h);
      }

      // 9. Cinematic vignette edge frame
      const vig = ctx.createRadialGradient(cx, cy, minDim * 0.3, cx, cy, Math.max(w, h) * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(3,3,6,0.72)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      if (elapsedMs >= RECAP_DURATION_MS) {
        triggerExit();
        return;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [isOpen, reducedMotion, useVideo, runId, triggerExit]);

  const activeBeat =
    BEATS.find((b) => elapsedSec >= b.startSec && elapsedSec < b.endSec) || BEATS[BEATS.length - 1];
  const showHoloCards = !useVideo && !reducedMotion && elapsedSec >= 4.6 && elapsedSec < 9.4;
  const showPortraitReveal = !useVideo && !reducedMotion && elapsedSec >= 9.3;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="recap-intro-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Sanjeev M 2026 Portfolio Recap"
          initial={{ opacity: 0 }}
          animate={{ opacity: exiting ? 0 : 1, scale: exiting ? 1.03 : 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: exiting ? EXIT_DURATION_MS / 1000 : 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] bg-[#030306] text-[#F5F3EE] overflow-hidden select-none print:hidden"
        >
          {/* Optional External Video Layer (only mounted when real video file exists in public/videos/) */}
          {useVideo && videoSrc && (
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              poster="/images/recap-poster.webp"
              onEnded={triggerExit}
              onError={() => setUseVideo(false)}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                setElapsedSec(v.currentTime);
                const dur = v.duration && Number.isFinite(v.duration) ? v.duration : 14;
                const p = Math.min(1, v.currentTime / dur);
                if (progressBarRef.current) progressBarRef.current.style.transform = `scaleX(${p})`;
                if (percentTextRef.current) {
                  percentTextRef.current.textContent = `${String(Math.max(1, Math.round(p * 100))).padStart(2, '0')}%`;
                }
              }}
              className="absolute inset-0 w-full h-full object-cover"
            >
              {videoSrc.webm && <source src="/videos/sanjeev-2026-recap.webm" type="video/webm" />}
              {videoSrc.mp4 && <source src="/videos/sanjeev-2026-recap.mp4" type="video/mp4" />}
            </video>
          )}

          {/* Built-in Live 14s Cinematic Canvas */}
          {!useVideo && !reducedMotion && (
            <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full" />
          )}

          {/* Act II Floating Holographic Milestone Cards */}
          <AnimatePresence>
            {showHoloCards && (
              <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
                {HOLO_CARDS.map((card) => {
                  const visible = elapsedSec >= card.delay && elapsedSec < 9.3;
                  if (!visible) return null;
                  return (
                    <motion.div
                      key={card.label}
                      initial={{ opacity: 0, scale: 0.88, x: `${card.x * 0.65}vw`, y: `${card.y * 0.85}vh` }}
                      animate={{ opacity: 1, scale: 1, x: `${card.x * 0.72}vw`, y: `${card.y}vh` }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      className={`hidden sm:flex flex-col px-4 py-2.5 rounded-md bg-[#0E1117]/80 backdrop-blur-md border shadow-2xl ${
                        card.tone === 'gold'
                          ? 'border-[#C9A961]/55 shadow-[#C9A961]/15'
                          : 'border-[#8B5CF6]/55 shadow-[#8B5CF6]/20'
                      }`}
                      style={{ position: 'absolute' }}
                    >
                      <span className="text-[10px] font-sans font-semibold tracking-[0.2em] uppercase text-[#B8B5AD]">
                        {card.label}
                      </span>
                      <span
                        className={`font-serif font-bold text-xl tabular-nums leading-tight mt-0.5 ${
                          card.tone === 'gold' ? 'text-[#C9A961]' : 'text-[#EDE9FE]'
                        }`}
                      >
                        {card.value}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </AnimatePresence>

          {/* Act III Hero Portrait Reveal with Geometric Gold Nano-Armor Lines */}
          <AnimatePresence>
            {(showPortraitReveal || reducedMotion) && (
              <motion.div
                key="hero-reveal-portrait"
                initial={{ opacity: 0, scale: 1.06 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none fixed inset-0 z-10 flex flex-col items-center justify-center pb-24 px-6"
              >
                <div className="relative w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center">
                  {/* Outer rotating hairline diamond rim */}
                  <div className="absolute inset-0 border border-[#C9A961]/45 rotate-45 rounded-sm" />
                  <div className="absolute inset-2 border border-[#8B5CF6]/35 rotate-45 rounded-sm" />
                  {/* Diagonal shoulder nano-armor frame accents */}
                  <div className="hidden sm:block absolute -left-20 bottom-2 w-20 h-px bg-gradient-to-l from-[#C9A961] to-transparent" />
                  <div className="hidden sm:block absolute -right-20 bottom-2 w-20 h-px bg-gradient-to-r from-[#C9A961] to-transparent" />
                  <div className="hidden sm:block absolute -left-14 bottom-5 w-14 h-px bg-gradient-to-l from-[#8B5CF6]/70 to-transparent" />
                  <div className="hidden sm:block absolute -right-14 bottom-5 w-14 h-px bg-gradient-to-r from-[#8B5CF6]/70 to-transparent" />

                  <div className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-full overflow-hidden border-2 border-[#C9A961]/80 shadow-[0_0_60px_rgba(201,169,97,0.32)] bg-[#0F1419]">
                    {!portraitFailed ? (
                      <img
                        src={PROFILE_DATA.profileImage}
                        alt="Sanjeev M"
                        referrerPolicy="no-referrer"
                        onError={() => setPortraitFailed(true)}
                        className="w-full h-full object-cover contrast-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-serif text-4xl font-bold text-[#C9A961]">
                        SM
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#030306]/55 via-transparent to-[#C9A961]/10" />
                  </div>
                </div>

                {reducedMotion && (
                  <div className="mt-8 text-center max-w-xl">
                    <p className="font-sans text-[11px] uppercase tracking-[0.26em] text-[#C9A961] font-semibold">
                      2026 Recap
                    </p>
                    <h2 className="font-serif text-3xl sm:text-5xl font-bold text-[#F5F3EE] mt-2 tracking-tight">
                      SANJEEV M
                    </h2>
                    <p className="font-sans text-sm sm:text-base uppercase tracking-[0.2em] text-[#C9A961] mt-2">
                      Iron Man Without Billions
                    </p>
                    <p className="font-sans text-xs text-[#B8B5AD] mt-4">
                      8+ Apps • 3.7M Tokens • 5 Internships • Top 40 / 50,000 Tata TYSIC • 7.1K+ LinkedIn • 200K+ X Reach
                    </p>
                    <button
                      type="button"
                      onClick={triggerExit}
                      className="pointer-events-auto mt-6 inline-flex items-center gap-2 h-10 px-6 rounded-md bg-[#C9A961] text-[#0F1419] font-sans text-xs font-bold uppercase tracking-wider hover:bg-[#D8BA74] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>Enter Portfolio</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Top Bar: Minimal Act Indicator + Skip Intro Button */}
          <div className="fixed top-0 inset-x-0 z-20 flex items-center justify-between px-5 sm:px-8 py-5 pointer-events-none">
            <div className="flex items-center gap-3">
              <Sparkles className="w-3.5 h-3.5 text-[#C9A961]" />
              <span className="font-sans text-[10px] sm:text-[11px] uppercase tracking-[0.24em] text-[#C9A961] font-semibold whitespace-nowrap">
                {activeBeat.eyebrow}
              </span>
              <div className="hidden sm:flex items-center gap-1.5 ml-2">
                {[1, 2, 3].map((actNum) => (
                  <span
                    key={actNum}
                    className={`h-0.5 transition-all duration-300 ${
                      activeBeat.act >= actNum ? 'w-6 bg-[#C9A961]' : 'w-3 bg-[#2A3038]'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              {!reducedMotion && (
                <button
                  type="button"
                  onClick={() => {
                    finishedRef.current = false;
                    startTimeRef.current = performance.now();
                    setElapsedSec(0);
                    setRunId((n) => n + 1);
                    if (videoRef.current) {
                      videoRef.current.currentTime = 0;
                      videoRef.current.play().catch(() => {});
                    }
                  }}
                  aria-label="Replay 2026 recap"
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-[#0E1117]/75 border border-[#2A3038] text-[#B8B5AD] hover:text-[#F5F3EE] hover:border-[#C9A961]/60 transition-colors font-sans text-xs font-medium backdrop-blur-md cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Replay</span>
                </button>
              )}

              <button
                type="button"
                id="skip_recap_intro_btn"
                onClick={triggerExit}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-md bg-[#0E1117]/85 border border-[#C9A961]/55 text-[#F5F3EE] hover:bg-[#C9A961] hover:text-[#0F1419] transition-colors font-sans text-xs font-semibold tracking-wide backdrop-blur-md cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Skip Intro</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Bottom-Center Beat Overlay Caption + 1–100% Progress Hairline */}
          {!reducedMotion && (
            <div className="pointer-events-none fixed bottom-0 inset-x-0 z-20 flex flex-col items-center px-5 pb-8 sm:pb-10">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeBeat.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="text-center max-w-3xl mb-5"
                >
                  {activeBeat.id === 'b7' ? (
                    <>
                      <h2 className="font-serif text-3xl sm:text-5xl font-bold text-[#F5F3EE] tracking-tight leading-none">
                        SANJEEV <span className="italic font-normal text-[#C9A961]">M</span>
                      </h2>
                      <p className="font-sans text-xs sm:text-sm font-semibold uppercase tracking-[0.26em] text-[#C9A961] mt-2.5">
                        IRON MAN WITHOUT BILLIONS
                      </p>
                    </>
                  ) : (
                    <p className="font-serif text-xl sm:text-3xl font-semibold text-[#F5F3EE] tracking-wide drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]">
                      {activeBeat.headline}
                    </p>
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Progress Bar + Tabular 1–100% Counter */}
              <div className="w-full max-w-md flex flex-col items-center gap-2">
                <div className="w-full h-[2px] bg-white/10 rounded-full overflow-hidden">
                  <div
                    ref={progressBarRef}
                    className="h-full w-full origin-left bg-gradient-to-r from-[#8B5CF6] via-[#C9A961] to-[#FFF4D1]"
                    style={{ transform: 'scaleX(0)' }}
                  />
                </div>
                <div className="w-full flex items-center justify-between font-sans text-[10px] uppercase tracking-[0.2em] text-[#8FA3B8]">
                  <span>2026 Portfolio Recap</span>
                  <span ref={percentTextRef} className="tabular-nums text-[#C9A961] font-semibold">
                    01%
                  </span>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
