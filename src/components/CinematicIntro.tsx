import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Repeat, RotateCcw, X } from 'lucide-react';
import {
  loadMaskAssets,
  renderProcessedMask,
  ProcessedMaskAsset,
  RGB,
} from './maskImageAssets';
import { renderPantherMask } from './pantherMaskGeometry';
import { renderIronManMask } from './ironManMaskGeometry';

export type IntroMode = 'intro' | 'loop';
type IntroPhase = 'playing' | 'blast' | 'split';

interface CinematicIntroProps {
  isOpen: boolean;
  initialMode?: IntroMode;
  onComplete: () => void;
}

interface MorphParticle {
  startAngle: number;
  startRadius: number;
  swirlTurns: number;
  imX: number;
  imY: number;
  imSize: number;
  imColor: RGB;
  bpX: number;
  bpY: number;
  bpSize: number;
  bpColor: RGB;
  bpIsSpecial: boolean;
  morphArcAngle: number;
  morphBurstRad: number;
  stagger: number;
  driftPhase: number;
  blastAngle: number;
  blastSpeed: number;
}

const DURATION_MS = 5000; // Full 5-second Iron Man → Black Panther sequence
const BLAST_MS = 280;     // Outward vibranium blast & center seam crack
const SPLIT_MS = 780;     // Mid-to-left/right masking shutter reveal into portfolio
const REDUCED_EXIT_MS = 280;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutExpo(x: number): number {
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

function easeInCubic(x: number): number {
  return x * x * x;
}

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgbString(a: RGB, b: RGB, t: number, alpha: number): string {
  const r = Math.round(lerp(a.r, b.r, t));
  const g = Math.round(lerp(a.g, b.g, t));
  const bl = Math.round(lerp(a.b, b.b, t));
  return `rgba(${r}, ${g}, ${bl}, ${alpha.toFixed(3)})`;
}

function buildMorphParticlesFromAssets(
  ironMan: ProcessedMaskAsset,
  panther: ProcessedMaskAsset
): MorphParticle[] {
  const total = Math.min(ironMan.pixels.length, panther.pixels.length);

  const sortByAngle = <T extends { nx: number; ny: number }>(arr: T[]) =>
    [...arr].sort((a, b) => Math.atan2(a.ny, a.nx) - Math.atan2(b.ny, b.nx));

  const sortedIM = sortByAngle(ironMan.pixels.slice(0, total));
  const sortedBP = sortByAngle(panther.pixels.slice(0, total));

  const particles: MorphParticle[] = [];
  for (let i = 0; i < total; i++) {
    const im = sortedIM[i];
    const bp = sortedBP[i];
    const dir = i % 2 === 0 ? 1 : -1;
    const baseAngle = Math.atan2(im.ny, im.nx);
    const bpAngle = Math.atan2(bp.ny, bp.nx);

    particles.push({
      startAngle: baseAngle + dir * (1.2 + Math.random() * 1.9),
      startRadius: 0.78 + Math.random() * 1.05,
      swirlTurns: dir * (0.9 + Math.random() * 1.55),
      imX: im.nx,
      imY: im.ny,
      imSize: im.size,
      imColor: im.color,
      bpX: bp.nx,
      bpY: bp.ny,
      bpSize: bp.size,
      bpColor: bp.color,
      bpIsSpecial: bp.isSpecial,
      morphArcAngle: baseAngle + dir * (0.85 + Math.random() * 1.4),
      morphBurstRad: 0.24 + Math.random() * 0.58,
      stagger: Math.random() * 0.08,
      driftPhase: Math.random() * Math.PI * 2,
      blastAngle: bpAngle + (Math.random() - 0.5) * 0.45,
      blastSpeed: 0.55 + Math.random() * 1.35,
    });
  }
  return particles;
}

interface TimelineState {
  x: number;
  y: number;
  size: number;
  colorT: number;
  alphaScale: number;
  isMovingFast: boolean;
}

function evaluateParticleAt(
  p: MorphParticle,
  rawT: number,
  isLoop: boolean,
  cx: number,
  cy: number,
  maskHeight: number
): TimelineState {
  const inEnd = 0.19;
  const gatherT = clamp01((rawT - p.stagger * 0.6) / (inEnd - p.stagger * 0.6));
  const gatherEase = easeOutExpo(gatherT);

  const morphStart = 0.40 + p.stagger * 0.35;
  const morphEnd = 0.65 + p.stagger * 0.35;
  const morphT = clamp01((rawT - morphStart) / (morphEnd - morphStart));
  const morphEase = easeInOutCubic(morphT);

  const disperseStart = 0.88;
  const disperseT = isLoop ? clamp01((rawT - disperseStart) / (1 - disperseStart)) : 0;
  const disperseEase = easeInCubic(disperseT);

  if (disperseEase > 0.001) {
    const orbitAngle = p.startAngle + p.swirlTurns * disperseEase;
    const orbitRad = maskHeight * p.startRadius * Math.pow(disperseEase, 0.85);
    const bpTargetX = cx + p.bpX * maskHeight;
    const bpTargetY = cy + p.bpY * maskHeight;
    return {
      x: lerp(bpTargetX, cx + Math.cos(orbitAngle) * orbitRad, disperseEase),
      y: lerp(bpTargetY, cy + Math.sin(orbitAngle) * orbitRad, disperseEase),
      size: lerp(p.bpSize, p.imSize, disperseEase) * (0.9 + disperseEase * 0.5),
      colorT: 1 - disperseEase,
      alphaScale: 0.45 + 0.55 * disperseEase,
      isMovingFast: true,
    };
  }

  if (rawT < inEnd + 0.06 && gatherT < 1) {
    const orbitBlend = 1 - gatherEase;
    const orbitAngle = p.startAngle + p.swirlTurns * orbitBlend;
    const orbitRad = maskHeight * p.startRadius * Math.pow(orbitBlend, 0.85);
    const imTargetX = cx + p.imX * maskHeight;
    const imTargetY = cy + p.imY * maskHeight;
    return {
      x: lerp(imTargetX, cx + Math.cos(orbitAngle) * orbitRad, orbitBlend),
      y: lerp(imTargetY, cy + Math.sin(orbitAngle) * orbitRad, orbitBlend),
      size: p.imSize * (0.9 + orbitBlend * 0.55),
      colorT: 0,
      alphaScale: 0.4 + 0.6 * orbitBlend,
      isMovingFast: orbitBlend > 0.05,
    };
  }

  if (rawT >= morphStart) {
    const imTargetX = cx + p.imX * maskHeight;
    const imTargetY = cy + p.imY * maskHeight;
    const bpTargetX = cx + p.bpX * maskHeight;
    const bpTargetY = cy + p.bpY * maskHeight;

    const swirlArc = Math.sin(morphT * Math.PI);
    const burstR = maskHeight * p.morphBurstRad * swirlArc;
    const burstAngle = p.morphArcAngle + morphT * Math.PI * 1.15;

    const baseX = lerp(imTargetX, bpTargetX, morphEase);
    const baseY = lerp(imTargetY, bpTargetY, morphEase);
    const microDrift = (1 - swirlArc) * maskHeight * 0.0022;

    return {
      x: baseX + Math.cos(burstAngle) * burstR + Math.sin(rawT * Math.PI * 4 + p.driftPhase) * microDrift,
      y: baseY + Math.sin(burstAngle) * burstR + Math.cos(rawT * Math.PI * 4 + p.driftPhase) * microDrift,
      size: lerp(p.imSize, p.bpSize, morphEase) * (0.92 + swirlArc * 0.72),
      colorT: morphEase,
      alphaScale: Math.max(0.28, swirlArc * 1.05 + (p.bpIsSpecial && morphT > 0.7 ? 0.55 : 0.24)),
      isMovingFast: swirlArc > 0.08,
    };
  }

  return {
    x: cx + p.imX * maskHeight + Math.sin(rawT * Math.PI * 4 + p.driftPhase) * maskHeight * 0.0016,
    y: cy + p.imY * maskHeight + Math.cos(rawT * Math.PI * 4 + p.driftPhase) * maskHeight * 0.0016,
    size: p.imSize * 0.9,
    colorT: 0,
    alphaScale: 0.30,
    isMovingFast: false,
  };
}

export const CinematicIntro: React.FC<CinematicIntroProps> = ({
  isOpen,
  initialMode = 'intro',
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const leftCanvasRef = useRef<HTMLCanvasElement>(null);
  const rightCanvasRef = useRef<HTMLCanvasElement>(null);

  const particlesRef = useRef<MorphParticle[]>([]);
  const assetsRef = useRef<{ ironMan: ProcessedMaskAsset; panther: ProcessedMaskAsset } | null>(null);
  const modeRef = useRef<IntroMode>(initialMode);
  const phaseRef = useRef<IntroPhase>('playing');
  const startTimeRef = useRef<number>(0);
  const blastStartRef = useRef<number>(0);
  const exitTimerRef = useRef<number | null>(null);

  const percentRef = useRef<HTMLSpanElement>(null);
  const barFillRef = useRef<HTMLDivElement>(null);
  const quoteOneRef = useRef<HTMLParagraphElement>(null);
  const quoteTwoRef = useRef<HTMLParagraphElement>(null);

  const [mode, setMode] = useState<IntroMode>(initialMode);
  const [phase, setPhase] = useState<IntroPhase>('playing');

  useEffect(() => {
    setMode(initialMode);
    modeRef.current = initialMode;
  }, [initialMode, isOpen]);

  const clearExitTimer = () => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  };

  // Copies left & right halves of the blasted live canvas onto the two shutter panels
  // so the blasted Black Panther mask literally splits open from mid → left & right.
  const snapshotSplitHalves = () => {
    const src = canvasRef.current;
    const left = leftCanvasRef.current;
    const right = rightCanvasRef.current;
    if (!src || !left || !right) return;

    const fullW = src.width;
    const fullH = src.height;
    const halfW = Math.ceil(fullW / 2);

    left.width = halfW;
    left.height = fullH;
    const lctx = left.getContext('2d');
    if (lctx) {
      lctx.clearRect(0, 0, halfW, fullH);
      lctx.drawImage(src, 0, 0, halfW, fullH, 0, 0, halfW, fullH);
    }

    const rightSrcW = fullW - halfW;
    right.width = rightSrcW;
    right.height = fullH;
    const rctx = right.getContext('2d');
    if (rctx) {
      rctx.clearRect(0, 0, rightSrcW, fullH);
      rctx.drawImage(src, halfW, 0, rightSrcW, fullH, 0, 0, rightSrcW, fullH);
    }
  };

  const startSplitReveal = () => {
    if (phaseRef.current === 'split') return;
    snapshotSplitHalves();
    phaseRef.current = 'split';
    setPhase('split');
    clearExitTimer();
    exitTimerRef.current = window.setTimeout(() => {
      onComplete();
    }, SPLIT_MS + 40);
  };

  const triggerBlastAndSplit = () => {
    if (phaseRef.current !== 'playing') return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      phaseRef.current = 'split';
      setPhase('split');
      clearExitTimer();
      exitTimerRef.current = window.setTimeout(() => {
        onComplete();
      }, REDUCED_EXIT_MS);
      return;
    }

    phaseRef.current = 'blast';
    blastStartRef.current = performance.now();
    setPhase('blast');
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        triggerBlastAndSplit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleReplay = () => {
    clearExitTimer();
    phaseRef.current = 'playing';
    setPhase('playing');
    startTimeRef.current = performance.now();
  };

  const toggleMode = () => {
    const next: IntroMode = mode === 'loop' ? 'intro' : 'loop';
    setMode(next);
    modeRef.current = next;
    if (next === 'intro') {
      clearExitTimer();
      phaseRef.current = 'playing';
      setPhase('playing');
      startTimeRef.current = performance.now();
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    phaseRef.current = 'playing';
    setPhase('playing');

    let cancelled = false;
    let rafId = 0;

    const drawCenterCrack = (cx: number, blastT: number) => {
      const crackAlpha = clamp01(blastT * 1.45);
      const beamW = 2 + Math.pow(blastT, 1.5) * 14;
      const halfH = height * (0.12 + easeOutExpo(blastT) * 0.65);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Wide vibranium violet vertical seam aura
      const outerGrad = ctx.createLinearGradient(cx - beamW * 4, 0, cx + beamW * 4, 0);
      outerGrad.addColorStop(0, 'rgba(124, 58, 237, 0)');
      outerGrad.addColorStop(0.5, `rgba(139, 92, 246, ${(crackAlpha * 0.85).toFixed(3)})`);
      outerGrad.addColorStop(1, 'rgba(124, 58, 237, 0)');
      ctx.fillStyle = outerGrad;
      ctx.fillRect(cx - beamW * 4, height * 0.5 - halfH, beamW * 8, halfH * 2);

      // Gold edge shimmer inside split seam
      const goldGrad = ctx.createLinearGradient(cx - beamW * 1.8, 0, cx + beamW * 1.8, 0);
      goldGrad.addColorStop(0, 'rgba(201, 169, 97, 0)');
      goldGrad.addColorStop(0.5, `rgba(229, 199, 123, ${(crackAlpha * 0.72).toFixed(3)})`);
      goldGrad.addColorStop(1, 'rgba(201, 169, 97, 0)');
      ctx.fillStyle = goldGrad;
      ctx.fillRect(cx - beamW * 1.8, height * 0.5 - halfH, beamW * 3.6, halfH * 2);

      // Blinding white-hot center cut line splitting the screen in half
      ctx.fillStyle = `rgba(250, 245, 255, ${crackAlpha.toFixed(3)})`;
      ctx.fillRect(cx - Math.max(1, beamW * 0.25), height * 0.5 - halfH, Math.max(2, beamW * 0.5), halfH * 2);

      ctx.restore();
    };

    const drawFrame = (now: number) => {
      if (cancelled) return;

      const currentPhase = phaseRef.current;
      if (currentPhase === 'split') {
        return; // Freeze rAF while CSS split shutter panels slide left & right
      }

      const cx = width * 0.5;
      const cy = height * 0.43;
      const baseMaskHeight = Math.min(height * 0.56, width * 0.68);
      const assets = assetsRef.current;

      // ─── BLAST PHASE: Black Panther mask surges & explodes right along the center seam ───
      if (currentPhase === 'blast') {
        const bElapsed = Math.max(0, now - blastStartRef.current);
        const blastT = Math.min(1, bElapsed / BLAST_MS);
        const blastEase = easeOutExpo(blastT);

        // Deep obsidian canvas
        ctx.fillStyle = '#030306';
        ctx.fillRect(0, 0, width, height);

        // Surging vibranium nebula flash behind mask
        const neb = ctx.createRadialGradient(cx, cy, baseMaskHeight * 0.05, cx, cy, Math.max(width, height) * 0.78);
        neb.addColorStop(0, `rgba(167, 139, 250, ${(0.55 + blastT * 0.25).toFixed(3)})`);
        neb.addColorStop(0.28, `rgba(124, 58, 237, ${(0.42).toFixed(3)})`);
        neb.addColorStop(0.62, `rgba(201, 169, 97, ${(0.14 * (1 - blastT * 0.4)).toFixed(3)})`);
        neb.addColorStop(1, 'rgba(3, 3, 6, 0)');
        ctx.fillStyle = neb;
        ctx.fillRect(0, 0, width, height);

        // Black Panther mask punches dramatically outward as it blasts apart
        const blastScale = baseMaskHeight * (1.06 + blastEase * 0.40);
        const maskAlpha = Math.max(0.25, 1 - Math.pow(blastT, 2.2) * 0.55);

        if (assets) {
          renderProcessedMask(ctx, assets.panther, {
            cx,
            cy,
            height: blastScale,
            alpha: maskAlpha,
            eyePower: 1.35 + blastEase * 0.6,
            rimPower: 1.4,
            flarePower: 0.75 + blastEase * 0.85,
            sheenPhase: 0.2,
            variant: 'panther',
          });
        } else {
          renderPantherMask(ctx, {
            cx,
            cy,
            scale: blastScale * 0.54,
            maskAlpha,
            eyePower: 1.4,
            goldPower: 1.1,
            rimPower: 1.4,
            flarePower: 1.2,
            sheenPhase: 0.2,
          });
        }

        // Violent outward radial vibranium sand blast with blazing streaks
        const particles = particlesRef.current;
        if (particles.length > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            const dist = baseMaskHeight * blastEase * p.blastSpeed * 0.92;
            const prevDist = baseMaskHeight * easeOutExpo(Math.max(0, blastT - 0.14)) * p.blastSpeed * 0.92;

            const originX = cx + p.bpX * baseMaskHeight * 1.06;
            const originY = cy + p.bpY * baseMaskHeight * 1.06;
            const dirX = Math.cos(p.blastAngle);
            const dirY = Math.sin(p.blastAngle);

            const x = originX + dirX * dist;
            const y = originY + dirY * dist;
            const px = originX + dirX * prevDist;
            const py = originY + dirY * prevDist;

            const a = Math.min(0.96, (0.45 + p.bpColor.b / 512) * (1 - blastT * 0.25));
            const col = `rgba(${p.bpColor.r}, ${p.bpColor.g}, ${p.bpColor.b}, ${a.toFixed(3)})`;

            ctx.strokeStyle = col;
            ctx.lineWidth = p.bpSize * (1.1 + blastT * 0.6);
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(x, y);
            ctx.stroke();

            ctx.fillStyle = col;
            ctx.fillRect(x - p.bpSize * 0.6, y - p.bpSize * 0.6, p.bpSize * 1.2, p.bpSize * 1.2);
          }
          ctx.restore();
        }

        // Dual massive shockwave blast rings
        const ringR = baseMaskHeight * (0.28 + blastEase * 1.85);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.strokeStyle = `rgba(139, 92, 246, ${(1 - blastT * 0.35).toFixed(3)})`;
        ctx.lineWidth = Math.max(2, (1 - blastT * 0.6) * 8);
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(229, 199, 123, ${(0.85 * (1 - blastT * 0.3)).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.5, (1 - blastT * 0.5) * 4);
        ctx.beginPath();
        ctx.arc(cx, cy, ringR * 0.84, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Blinding vertical center seam crack preparing to split left & right
        drawCenterCrack(cx, blastT);

        // Sync 100% locked
        if (percentRef.current) percentRef.current.textContent = '100';
        if (barFillRef.current) barFillRef.current.style.transform = 'scaleX(1)';

        if (blastT >= 1) {
          startSplitReveal();
          return;
        }
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      // ─── PLAYING PHASE: 5-Second Iron Man → Black Panther Sequence ───
      const elapsed = Math.max(0, now - startTimeRef.current);
      const currentMode = modeRef.current;
      const isLoop = currentMode === 'loop';
      const rawT = isLoop ? (elapsed % DURATION_MS) / DURATION_MS : Math.min(1, elapsed / DURATION_MS);

      ctx.fillStyle = '#030306';
      ctx.fillRect(0, 0, width, height);

      // Update 1–100% counter, hairline bar & phase quotes directly via refs (zero React re-renders)
      const pct = Math.max(1, Math.min(100, Math.round(rawT * 99) + 1));
      if (percentRef.current) {
        percentRef.current.textContent = String(pct);
      }
      if (barFillRef.current) {
        barFillRef.current.style.transform = `scaleX(${Math.max(0.01, Math.min(1, rawT))})`;
        barFillRef.current.style.background =
          rawT < 0.48
            ? 'linear-gradient(90deg, #DC2626 0%, #F5C542 100%)'
            : 'linear-gradient(90deg, #7C3AED 0%, #8B5CF6 55%, #C9A961 100%)';
      }
      const qBlend = clamp01((rawT - 0.44) / 0.12);
      if (quoteOneRef.current) {
        quoteOneRef.current.style.opacity = (1 - qBlend).toFixed(3);
        quoteOneRef.current.style.transform = `translateY(${(-qBlend * 6).toFixed(2)}px)`;
      }
      if (quoteTwoRef.current) {
        quoteTwoRef.current.style.opacity = qBlend.toFixed(3);
        quoteTwoRef.current.style.transform = `translateY(${((1 - qBlend) * 6).toFixed(2)}px)`;
      }

      if (prefersReducedMotion) {
        if (assets) {
          if (rawT < 0.5) {
            renderProcessedMask(ctx, assets.ironMan, {
              cx, cy, height: baseMaskHeight, alpha: 1, eyePower: 0.9, rimPower: 0.85, flarePower: 0.4, sheenPhase: 0, variant: 'ironman',
            });
          } else {
            renderProcessedMask(ctx, assets.panther, {
              cx, cy, height: baseMaskHeight, alpha: 1, eyePower: 0.95, rimPower: 0.9, flarePower: 0.45, sheenPhase: 0, variant: 'panther',
            });
          }
        }
        if (!isLoop && elapsed >= DURATION_MS) {
          triggerBlastAndSplit();
          return;
        }
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      // Dynamic camera zoom punch across the 5-second act structure
      let cameraZoom = 1.0;
      if (rawT < 0.22) {
        cameraZoom = 0.9 + easeOutExpo(rawT / 0.22) * 0.1;
      } else if (rawT < 0.42) {
        cameraZoom = 1.0 + ((rawT - 0.22) / 0.20) * 0.045;
      } else if (rawT < 0.62) {
        const mt = (rawT - 0.42) / 0.20;
        cameraZoom = 1.045 - Math.sin(mt * Math.PI) * 0.095;
      } else if (rawT < 0.88) {
        cameraZoom = 1.0 + ((rawT - 0.62) / 0.26) * 0.055;
      } else {
        cameraZoom = isLoop
          ? 1.055 - easeInCubic((rawT - 0.88) / 0.12) * 0.155
          : 1.055 + easeOutExpo((rawT - 0.88) / 0.12) * 0.025;
      }
      const maskHeight = baseMaskHeight * cameraZoom;

      // Ambient atmospheric glow transitioning crimson/gold -> vibranium purple
      const colorShift = clamp01((rawT - 0.42) / 0.18);
      const mistPower = isLoop
        ? Math.sin(rawT * Math.PI) * 0.46
        : clamp01(rawT * 3.5) * 0.48;
      const mistR = Math.round(lerp(220, 124, colorShift));
      const mistG = Math.round(lerp(38, 58, colorShift));
      const mistB = Math.round(lerp(38, 237, colorShift));
      const mist = ctx.createRadialGradient(cx, cy, maskHeight * 0.04, cx, cy, Math.max(width, height) * 0.64);
      mist.addColorStop(0, `rgba(${mistR}, ${mistG}, ${mistB}, ${(mistPower * 0.28).toFixed(3)})`);
      mist.addColorStop(0.4, `rgba(201, 169, 97, ${(mistPower * 0.08).toFixed(3)})`);
      mist.addColorStop(1, 'rgba(3, 3, 6, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, 0, width, height);

      // ─── ACT 1: Iron Man Mark Helmet (Gold & Crimson Red) ───
      const imAlphaIn = easeOutExpo(clamp01((rawT - 0.13) / 0.11));
      const imAlphaOut = 1 - easeInCubic(clamp01((rawT - 0.39) / 0.10));
      const imAlpha = imAlphaIn * imAlphaOut;
      const imEyePower = easeOutExpo(clamp01((rawT - 0.16) / 0.07)) * imAlphaOut;
      const imRimPower = clamp01((rawT - 0.10) / 0.12) * imAlphaOut;
      let imFlare = 0;
      if (rawT >= 0.21 && rawT <= 0.38) {
        imFlare = Math.pow(Math.sin(((rawT - 0.21) / 0.17) * Math.PI), 1.3);
      }
      const imSheen = -1.2 + clamp01((rawT - 0.18) / 0.20) * 2.4;

      if (imAlpha > 0.005 || imEyePower > 0.005) {
        if (assets) {
          renderProcessedMask(ctx, assets.ironMan, {
            cx,
            cy,
            height: maskHeight,
            alpha: imAlpha,
            eyePower: imEyePower,
            rimPower: imRimPower,
            flarePower: imFlare,
            sheenPhase: imSheen,
            variant: 'ironman',
          });
        } else {
          renderIronManMask(ctx, {
            cx,
            cy,
            scale: maskHeight * 0.54,
            maskAlpha: imAlpha,
            eyePower: imEyePower,
            rimPower: imRimPower,
            flarePower: imFlare,
            sheenPhase: imSheen,
          });
        }
      }

      // ─── ACT 2 & 3: Black Panther Mask (Vibranium Purple & Gold) ───
      const bpAlphaIn = easeOutExpo(clamp01((rawT - 0.56) / 0.11));
      const bpAlphaOut = isLoop ? 1 - easeInCubic(clamp01((rawT - 0.86) / 0.08)) : 1;
      const bpAlpha = bpAlphaIn * bpAlphaOut;
      const bpEyePower = easeOutExpo(clamp01((rawT - 0.60) / 0.08)) * bpAlphaOut;
      const bpRimPower = clamp01((rawT - 0.53) / 0.12) * bpAlphaOut;
      let bpFlare = 0;
      if (rawT >= 0.63 && rawT <= 0.86) {
        bpFlare = Math.pow(Math.sin(((rawT - 0.63) / 0.23) * Math.PI), 1.35);
      } else if (!isLoop && rawT > 0.86) {
        bpFlare = 0.28 + 0.36 * easeInCubic((rawT - 0.86) / 0.14);
      }
      const bpSheen = -1.2 + clamp01((rawT - 0.62) / 0.24) * 2.4;

      if (bpAlpha > 0.005 || bpEyePower > 0.005) {
        if (assets) {
          renderProcessedMask(ctx, assets.panther, {
            cx,
            cy,
            height: maskHeight,
            alpha: bpAlpha,
            eyePower: bpEyePower,
            rimPower: bpRimPower,
            flarePower: bpFlare,
            sheenPhase: bpSheen,
            variant: 'panther',
          });
        } else {
          renderPantherMask(ctx, {
            cx,
            cy,
            scale: maskHeight * 0.54,
            maskAlpha: bpAlpha,
            eyePower: bpEyePower,
            goldPower: bpAlpha,
            rimPower: bpRimPower,
            flarePower: bpFlare,
            sheenPhase: bpSheen,
          });
        }
      }

      // ─── Kinetic Morph Particles & High-Speed Velocity Streaks ───
      const particles = particlesRef.current;
      if (particles.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const prevT = isLoop ? (rawT - 0.008 + 1) % 1 : Math.max(0, rawT - 0.008);
        const maskSolidPeak = Math.max(imAlpha, bpAlpha);
        const restingDim = maskSolidPeak > 0.68 ? 1 - (maskSolidPeak - 0.68) * 1.45 : 1;

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const curr = evaluateParticleAt(p, rawT, isLoop, cx, cy, maskHeight);
          const alpha = Math.min(0.95, curr.alphaScale * (0.22 + 0.78 * restingDim));
          if (alpha < 0.04) continue;

          if (curr.isMovingFast) {
            const prev = evaluateParticleAt(p, prevT, isLoop, cx, cy, maskHeight);
            const dx = curr.x - prev.x;
            const dy = curr.y - prev.y;
            if (dx * dx + dy * dy > 3) {
              ctx.strokeStyle = lerpRgbString(p.imColor, p.bpColor, curr.colorT, Math.min(0.84, alpha * 0.78));
              ctx.lineWidth = curr.size * 0.92;
              ctx.beginPath();
              ctx.moveTo(prev.x, prev.y);
              ctx.lineTo(curr.x, curr.y);
              ctx.stroke();
            }
          }

          ctx.fillStyle = lerpRgbString(p.imColor, p.bpColor, curr.colorT, alpha);
          const r = curr.size;
          ctx.fillRect(curr.x - r * 0.5, curr.y - r * 0.5, r, r);
        }
        ctx.restore();
      }

      // ─── Shockwave Rings (Iron Man lock, Switch pulse, Black Panther lock) ───
      const drawShockwave = (start: number, dur: number, colorOuter: string, colorInner: string) => {
        if (rawT < start || rawT > start + dur) return;
        const wt = (rawT - start) / dur;
        const waveR = maskHeight * (0.18 + easeOutExpo(wt) * 1.05);
        const waveA = (1 - wt) * 0.52;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.strokeStyle = `rgba(${colorOuter}, ${waveA.toFixed(3)})`;
        ctx.lineWidth = Math.max(1, (1 - wt) * 4);
        ctx.beginPath();
        ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(${colorInner}, ${(waveA * 0.65).toFixed(3)})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(cx, cy, waveR * 0.92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      };

      drawShockwave(0.20, 0.14, '239, 68, 68', '245, 197, 66');
      drawShockwave(0.47, 0.15, '139, 92, 246', '239, 68, 68');
      drawShockwave(0.62, 0.14, '139, 92, 246', '201, 169, 97');

      // Midpoint energy flash on Iron Man → Black Panther switch
      if (rawT >= 0.48 && rawT <= 0.56) {
        const ft = Math.sin(((rawT - 0.48) / 0.08) * Math.PI);
        const flash = ctx.createRadialGradient(cx, cy, 0, cx, cy, maskHeight * 0.78);
        flash.addColorStop(0, `rgba(245, 243, 255, ${(ft * 0.36).toFixed(3)})`);
        flash.addColorStop(0.35, `rgba(139, 92, 246, ${(ft * 0.24).toFixed(3)})`);
        flash.addColorStop(0.68, `rgba(201, 169, 97, ${(ft * 0.11).toFixed(3)})`);
        flash.addColorStop(1, 'rgba(3, 3, 6, 0)');
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = flash;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // Cinema obsidian vignette
      const vig = ctx.createRadialGradient(
        cx,
        cy,
        Math.min(width, height) * 0.3,
        cx,
        cy,
        Math.max(width, height) * 0.8
      );
      vig.addColorStop(0, 'rgba(3, 3, 6, 0)');
      vig.addColorStop(1, 'rgba(2, 2, 4, 0.72)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);

      if (!isLoop && elapsed >= DURATION_MS) {
        triggerBlastAndSplit();
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    const targetCount = width < 640 ? 2200 : 3800;
    loadMaskAssets(targetCount)
      .then((loaded) => {
        if (cancelled) return;
        assetsRef.current = loaded;
        particlesRef.current = buildMorphParticlesFromAssets(loaded.ironMan, loaded.panther);
        startTimeRef.current = performance.now();
        rafId = requestAnimationFrame(drawFrame);
      })
      .catch((err) => {
        console.warn('Mask asset load failed, using procedural fallback:', err);
        if (cancelled) return;
        startTimeRef.current = performance.now();
        rafId = requestAnimationFrame(drawFrame);
      });

    return () => {
      cancelled = true;
      clearExitTimer();
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [isOpen]);

  const isSplitting = phase === 'split';
  const isBlasting = phase === 'blast';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="cinematic-intro-overlay"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className={`fixed inset-0 z-[100] overflow-hidden select-none print:hidden ${
            isSplitting ? 'bg-transparent pointer-events-none' : 'bg-[#030306]'
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Iron Man to Black Panther portfolio intro"
        >
          {/* Live full-bleed motion graphic canvas (active during playing & blast) */}
          <canvas
            ref={canvasRef}
            className={`block w-full h-full ${
              isSplitting ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
            onClick={() => {
              if (mode === 'intro' && phase === 'playing') triggerBlastAndSplit();
            }}
          />

          {/* ─── Left Split Masking Curtain (slides from mid → left edge) ─── */}
          <motion.div
            initial={false}
            animate={{ x: isSplitting ? '-102%' : '0%' }}
            transition={{ duration: SPLIT_MS / 1000, ease: [0.77, 0, 0.175, 1] }}
            className={`fixed top-0 left-0 bottom-0 w-1/2 overflow-hidden z-20 will-change-transform ${
              isSplitting ? 'visible' : 'invisible pointer-events-none'
            }`}
          >
            <canvas ref={leftCanvasRef} className="block w-full h-full" />
            {/* Glowing vibranium purple & champagne gold inner split seam */}
            <div
              className="absolute top-0 right-0 bottom-0 w-[3px]"
              style={{
                background: 'linear-gradient(180deg, rgba(124,58,237,0.3) 0%, #C4B5FD 35%, #E5C77B 55%, #8B5CF6 75%, rgba(124,58,237,0.3) 100%)',
                boxShadow: '0 0 24px 4px rgba(139, 92, 246, 0.85), 0 0 42px 8px rgba(201, 169, 97, 0.35)',
              }}
            />
          </motion.div>

          {/* ─── Right Split Masking Curtain (slides from mid → right edge) ─── */}
          <motion.div
            initial={false}
            animate={{ x: isSplitting ? '102%' : '0%' }}
            transition={{ duration: SPLIT_MS / 1000, ease: [0.77, 0, 0.175, 1] }}
            className={`fixed top-0 right-0 bottom-0 w-1/2 overflow-hidden z-20 will-change-transform ${
              isSplitting ? 'visible' : 'invisible pointer-events-none'
            }`}
          >
            <canvas ref={rightCanvasRef} className="block w-full h-full" />
            {/* Glowing vibranium purple & champagne gold inner split seam */}
            <div
              className="absolute top-0 left-0 bottom-0 w-[3px]"
              style={{
                background: 'linear-gradient(180deg, rgba(124,58,237,0.3) 0%, #C4B5FD 35%, #E5C77B 55%, #8B5CF6 75%, rgba(124,58,237,0.3) 100%)',
                boxShadow: '0 0 24px 4px rgba(139, 92, 246, 0.85), 0 0 42px 8px rgba(201, 169, 97, 0.35)',
              }}
            />
          </motion.div>

          {/* Bottom-center 1–100 loading counter & quote (fades cleanly right as the blast starts) */}
          <div
            className={`pointer-events-none fixed inset-x-0 bottom-20 sm:bottom-10 z-10 flex flex-col items-center px-6 text-center transition-opacity duration-200 ${
              isBlasting || isSplitting ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <div className="flex items-baseline gap-1 text-[#F5F3EE] mb-3">
              <span
                ref={percentRef}
                className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums leading-none"
              >
                1
              </span>
              <span className="font-sans text-xs font-medium text-[#C9A961]">%</span>
            </div>

            <div className="w-48 sm:w-64 h-[2px] rounded-full bg-[#2A3038]/80 overflow-hidden mb-3.5">
              <div
                ref={barFillRef}
                className="h-full w-full origin-left"
                style={{
                  transform: 'scaleX(0.01)',
                  background: 'linear-gradient(90deg, #DC2626 0%, #F5C542 100%)',
                }}
              />
            </div>

            <div className="relative h-10 sm:h-8 w-full max-w-xs sm:max-w-md flex items-center justify-center">
              <p
                ref={quoteOneRef}
                className="absolute inset-x-0 font-serif italic text-sm sm:text-base text-[#E5E0D5] tracking-wide leading-snug"
                style={{ opacity: 1 }}
              >
                &ldquo;Forging ideas in gold and fire.&rdquo;
              </p>
              <p
                ref={quoteTwoRef}
                className="absolute inset-x-0 font-serif italic text-sm sm:text-base text-[#E5E0D5] tracking-wide leading-snug"
                style={{ opacity: 0 }}
              >
                &ldquo;Built for precision. Designed to endure.&rdquo;
              </p>
            </div>
          </div>

          {/* Discreet close control (top-right) */}
          {!isSplitting && !isBlasting && (
            <button
              type="button"
              onClick={triggerBlastAndSplit}
              aria-label="Skip intro"
              className="absolute top-5 right-5 z-30 w-10 h-10 rounded-md bg-[#0A0912]/70 border border-[#2A3038] text-[#B8B5AD] hover:text-[#F5F3EE] hover:border-[#C9A961] transition-colors flex items-center justify-center backdrop-blur-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A961]"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Discreet corner controls */}
          {!isSplitting && !isBlasting && (
            <div
              className={`absolute bottom-5 right-5 z-30 flex items-center gap-2 transition-opacity duration-200 ${
                mode === 'loop' ? 'opacity-100' : 'opacity-0 hover:opacity-100 focus-within:opacity-100'
              }`}
            >
              <button
                type="button"
                onClick={toggleMode}
                className={`h-9 px-3 rounded-md border text-xs font-sans font-medium flex items-center gap-1.5 backdrop-blur-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] ${
                  mode === 'loop'
                    ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-[#EDE9FE]'
                    : 'bg-[#0A0912]/75 border-[#2A3038] text-[#B8B5AD] hover:text-[#F5F3EE] hover:border-[#C9A961]'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>{mode === 'loop' ? 'Looping' : 'Loop'}</span>
              </button>

              <button
                type="button"
                onClick={handleReplay}
                aria-label="Replay 5s intro"
                className="h-9 px-3 rounded-md bg-[#0A0912]/75 border border-[#2A3038] text-xs font-sans font-medium text-[#B8B5AD] hover:text-[#F5F3EE] hover:border-[#C9A961] transition-colors flex items-center gap-1.5 backdrop-blur-sm cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A961]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay</span>
              </button>

              <button
                type="button"
                onClick={triggerBlastAndSplit}
                className="h-9 px-3.5 rounded-md bg-[#C9A961] text-[#0F1419] hover:bg-[#D8BC79] text-xs font-sans font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A961]"
              >
                Enter
              </button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
