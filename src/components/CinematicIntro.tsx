import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Repeat, RotateCcw, X } from 'lucide-react';
import { renderPantherMask, sampleMaskTargets } from './pantherMaskGeometry';
import { renderIronManMask, sampleIronManTargets } from './ironManMaskGeometry';

export type IntroMode = 'intro' | 'loop';

interface CinematicIntroProps {
  isOpen: boolean;
  initialMode?: IntroMode;
  onComplete: () => void;
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface MorphParticle {
  // Starting orbital vortex (crimson/gold for Iron Man convergence)
  startAngle: number;
  startRadius: number;
  swirlTurns: number;
  // Iron Man helmet target
  imX: number;
  imY: number;
  imSize: number;
  imColor: RGB;
  // Black Panther mask target
  bpX: number;
  bpY: number;
  bpSize: number;
  bpColor: RGB;
  bpIsSpecial: boolean;
  // Morph vortex arc offset
  morphArcAngle: number;
  morphBurstRad: number;
  stagger: number;
  driftPhase: number;
}

const DURATION_MS = 5000; // Full 5-second Iron Man → Black Panther cinematic sequence
const EXIT_FADE_MS = 380;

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

function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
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

function buildMorphParticles(count: number): MorphParticle[] {
  const imTargets = sampleIronManTargets(count);
  const bpTargets = sampleMaskTargets(count);
  const total = Math.min(imTargets.length, bpTargets.length);

  // Pair points cleanly by polar angle around center for fluid nanotech swirl morph
  const sortByAngle = <T extends { nx: number; ny: number }>(arr: T[]) =>
    [...arr].sort((a, b) => Math.atan2(a.ny, a.nx) - Math.atan2(b.ny, b.nx));

  const sortedIM = sortByAngle(imTargets.slice(0, total));
  const sortedBP = sortByAngle(bpTargets.slice(0, total));

  const purplePalette = ['#8B5CF6', '#7C3AED', '#A78BFA', '#6D28D9'];

  const particles: MorphParticle[] = [];
  for (let i = 0; i < total; i++) {
    const im = sortedIM[i];
    const bp = sortedBP[i];
    const dir = i % 2 === 0 ? 1 : -1;
    const baseAngle = Math.atan2(im.ny, im.nx);

    let bpHex = purplePalette[i % purplePalette.length];
    if (bp.kind === 'eye') {
      bpHex = i % 3 === 0 ? '#F5F3FF' : '#C4B5FD';
    } else if (bp.kind === 'gold') {
      bpHex = i % 2 === 0 ? '#E5C77B' : '#C9A961';
    } else if (bp.kind === 'violet') {
      bpHex = i % 2 === 0 ? '#7C3AED' : '#8B5CF6';
    }

    particles.push({
      startAngle: baseAngle + dir * (1.2 + Math.random() * 1.9),
      startRadius: 1.55 + Math.random() * 2.0,
      swirlTurns: dir * (0.9 + Math.random() * 1.55),
      imX: im.nx,
      imY: im.ny,
      imSize: im.size,
      imColor: hexToRgb(im.hex),
      bpX: bp.nx,
      bpY: bp.ny,
      bpSize: bp.size,
      bpColor: hexToRgb(bpHex),
      bpIsSpecial: bp.kind === 'eye' || bp.kind === 'gold',
      morphArcAngle: baseAngle + dir * (0.85 + Math.random() * 1.4),
      morphBurstRad: 0.45 + Math.random() * 1.15,
      stagger: Math.random() * 0.08,
      driftPhase: Math.random() * Math.PI * 2,
    });
  }
  return particles;
}

interface TimelineState {
  x: number;
  y: number;
  size: number;
  colorT: number; // 0 = Iron Man palette, 1 = Black Panther palette
  alphaScale: number;
  isMovingFast: boolean;
}

function evaluateParticleAt(
  p: MorphParticle,
  rawT: number,
  isLoop: boolean,
  cx: number,
  cy: number,
  scale: number
): TimelineState {
  // Phase 1: Converge to Iron Man Mark helmet (0.00 -> 0.19)
  const inEnd = 0.19;
  const gatherT = clamp01((rawT - p.stagger * 0.6) / (inEnd - p.stagger * 0.6));
  const gatherEase = easeOutExpo(gatherT);

  // Phase 2: Morph burst from Iron Man -> Black Panther (0.40 -> 0.65)
  const morphStart = 0.40 + p.stagger * 0.35;
  const morphEnd = 0.65 + p.stagger * 0.35;
  const morphT = clamp01((rawT - morphStart) / (morphEnd - morphStart));
  const morphEase = easeInOutCubic(morphT);

  // Phase 3 (loop mode only): Disperse Black Panther seamlessly back to start orbit (0.88 -> 1.00)
  const disperseStart = 0.88;
  const disperseT = isLoop ? clamp01((rawT - disperseStart) / (1 - disperseStart)) : 0;
  const disperseEase = easeInCubic(disperseT);

  if (disperseEase > 0.001) {
    // Unwind cleanly to exact start position so t=1.0 === t=0.0
    const orbitAngle = p.startAngle + p.swirlTurns * disperseEase;
    const orbitRad = scale * p.startRadius * Math.pow(disperseEase, 0.85);
    const bpTargetX = cx + p.bpX * scale;
    const bpTargetY = cy + p.bpY * scale;
    const x = lerp(bpTargetX, cx + Math.cos(orbitAngle) * orbitRad, disperseEase);
    const y = lerp(bpTargetY, cy + Math.sin(orbitAngle) * orbitRad, disperseEase);
    return {
      x,
      y,
      size: lerp(p.bpSize, p.imSize, disperseEase) * (0.9 + disperseEase * 0.5),
      colorT: 1 - disperseEase,
      alphaScale: 0.45 + 0.55 * disperseEase,
      isMovingFast: true,
    };
  }

  if (rawT < inEnd + 0.06 && gatherT < 1) {
    const orbitBlend = 1 - gatherEase;
    const orbitAngle = p.startAngle + p.swirlTurns * orbitBlend;
    const orbitRad = scale * p.startRadius * Math.pow(orbitBlend, 0.85);
    const imTargetX = cx + p.imX * scale;
    const imTargetY = cy + p.imY * scale;
    const x = lerp(imTargetX, cx + Math.cos(orbitAngle) * orbitRad, orbitBlend);
    const y = lerp(imTargetY, cy + Math.sin(orbitAngle) * orbitRad, orbitBlend);
    return {
      x,
      y,
      size: p.imSize * (0.9 + orbitBlend * 0.55),
      colorT: 0,
      alphaScale: 0.4 + 0.6 * orbitBlend,
      isMovingFast: orbitBlend > 0.05,
    };
  }

  if (rawT >= morphStart) {
    const imTargetX = cx + p.imX * scale;
    const imTargetY = cy + p.imY * scale;
    const bpTargetX = cx + p.bpX * scale;
    const bpTargetY = cy + p.bpY * scale;

    // Dramatic outward vortex arc peak at midpoint morphT = 0.5
    const swirlArc = Math.sin(morphT * Math.PI);
    const burstR = scale * p.morphBurstRad * swirlArc;
    const burstAngle = p.morphArcAngle + morphT * Math.PI * 1.15;

    const baseX = lerp(imTargetX, bpTargetX, morphEase);
    const baseY = lerp(imTargetY, bpTargetY, morphEase);
    const microDrift = (1 - swirlArc) * scale * 0.004;

    return {
      x: baseX + Math.cos(burstAngle) * burstR + Math.sin(rawT * Math.PI * 4 + p.driftPhase) * microDrift,
      y: baseY + Math.sin(burstAngle) * burstR + Math.cos(rawT * Math.PI * 4 + p.driftPhase) * microDrift,
      size: lerp(p.imSize, p.bpSize, morphEase) * (0.92 + swirlArc * 0.72),
      colorT: morphEase,
      alphaScale: Math.max(0.28, swirlArc * 1.05 + (p.bpIsSpecial && morphT > 0.7 ? 0.52 : 0.28)),
      isMovingFast: swirlArc > 0.08,
    };
  }

  // Holding tightly on Iron Man helmet silhouette
  return {
    x: cx + p.imX * scale + Math.sin(rawT * Math.PI * 4 + p.driftPhase) * scale * 0.003,
    y: cy + p.imY * scale + Math.cos(rawT * Math.PI * 4 + p.driftPhase) * scale * 0.003,
    size: p.imSize * 0.9,
    colorT: 0,
    alphaScale: 0.34,
    isMovingFast: false,
  };
}

export const CinematicIntro: React.FC<CinematicIntroProps> = ({
  isOpen,
  initialMode = 'intro',
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<MorphParticle[]>([]);
  const modeRef = useRef<IntroMode>(initialMode);
  const startTimeRef = useRef<number>(0);
  const exitingRef = useRef<boolean>(false);

  const [mode, setMode] = useState<IntroMode>(initialMode);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    modeRef.current = initialMode;
  }, [initialMode, isOpen]);

  const triggerExit = () => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    setIsExiting(true);
    window.setTimeout(() => {
      exitingRef.current = false;
      setIsExiting(false);
      onComplete();
    }, EXIT_FADE_MS);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        triggerExit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleReplay = () => {
    exitingRef.current = false;
    setIsExiting(false);
    startTimeRef.current = performance.now();
  };

  const toggleMode = () => {
    const next: IntroMode = mode === 'loop' ? 'intro' : 'loop';
    setMode(next);
    modeRef.current = next;
    if (next === 'intro') {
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

    const targetCount = width < 640 ? 2000 : 3500;
    if (particlesRef.current.length === 0) {
      particlesRef.current = buildMorphParticles(targetCount);
    }
    const particles = particlesRef.current;

    startTimeRef.current = performance.now();
    exitingRef.current = false;
    setIsExiting(false);

    let rafId = 0;

    const drawFrame = (now: number) => {
      const elapsed = Math.max(0, now - startTimeRef.current);
      const currentMode = modeRef.current;
      const isLoop = currentMode === 'loop';
      const rawT = isLoop ? (elapsed % DURATION_MS) / DURATION_MS : Math.min(1, elapsed / DURATION_MS);

      // Deep obsidian void canvas
      ctx.fillStyle = '#030306';
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const baseScale = Math.min(width, height) * (width < 640 ? 0.36 : 0.34);

      if (prefersReducedMotion) {
        if (rawT < 0.5) {
          renderIronManMask(ctx, {
            cx,
            cy,
            scale: baseScale,
            maskAlpha: 1,
            eyePower: 1,
            rimPower: 0.9,
            flarePower: 0.45,
            sheenPhase: 0,
          });
        } else {
          renderPantherMask(ctx, {
            cx,
            cy,
            scale: baseScale,
            maskAlpha: 1,
            eyePower: 1,
            goldPower: 0.9,
            rimPower: 0.9,
            flarePower: 0.45,
            sheenPhase: 0,
          });
        }
        if (!isLoop && elapsed >= DURATION_MS) {
          triggerExit();
          return;
        }
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      // Smooth camera zoom punch across the 5-second act structure
      let cameraZoom = 1.0;
      if (rawT < 0.22) {
        cameraZoom = 0.9 + easeOutExpo(rawT / 0.22) * 0.1;
      } else if (rawT < 0.42) {
        cameraZoom = 1.0 + ((rawT - 0.22) / 0.20) * 0.045;
      } else if (rawT < 0.62) {
        // Dramatic pullback + punch during the nanotech mask switch
        const mt = (rawT - 0.42) / 0.20;
        cameraZoom = 1.045 - Math.sin(mt * Math.PI) * 0.095;
      } else if (rawT < 0.88) {
        cameraZoom = 1.0 + ((rawT - 0.62) / 0.26) * 0.055;
      } else {
        cameraZoom = isLoop
          ? 1.055 - easeInCubic((rawT - 0.88) / 0.12) * 0.155
          : 1.055 + easeOutExpo((rawT - 0.88) / 0.12) * 0.08;
      }
      const scale = baseScale * cameraZoom;

      // Subtle atmospheric ambient light transitioning crimson/gold -> vibranium purple
      const colorShift = clamp01((rawT - 0.42) / 0.18);
      const mistPower = isLoop
        ? Math.sin(rawT * Math.PI) * 0.46
        : clamp01(rawT * 3.5) * 0.48;
      const mistR = Math.round(lerp(220, 124, colorShift));
      const mistG = Math.round(lerp(38, 58, colorShift));
      const mistB = Math.round(lerp(38, 237, colorShift));
      const mist = ctx.createRadialGradient(cx, cy, scale * 0.05, cx, cy, Math.max(width, height) * 0.65);
      mist.addColorStop(0, `rgba(${mistR}, ${mistG}, ${mistB}, ${(mistPower * 0.30).toFixed(3)})`);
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
      const imSheen = -1.4 + clamp01((rawT - 0.18) / 0.20) * 2.8;

      if (imAlpha > 0.005 || imEyePower > 0.005) {
        renderIronManMask(ctx, {
          cx,
          cy,
          scale,
          maskAlpha: imAlpha,
          eyePower: imEyePower,
          rimPower: imRimPower,
          flarePower: imFlare,
          sheenPhase: imSheen,
        });
      }

      // ─── ACT 2 & 3: Black Panther Mask (Vibranium Purple & Gold) ───
      const bpAlphaIn = easeOutExpo(clamp01((rawT - 0.56) / 0.11));
      const bpAlphaOut = isLoop ? 1 - easeInCubic(clamp01((rawT - 0.86) / 0.08)) : 1;
      const bpAlpha = bpAlphaIn * bpAlphaOut;
      const bpEyePower = easeOutExpo(clamp01((rawT - 0.60) / 0.08)) * bpAlphaOut;
      const bpGoldPower = easeOutExpo(clamp01((rawT - 0.62) / 0.10)) * bpAlphaOut;
      const bpRimPower = clamp01((rawT - 0.53) / 0.12) * bpAlphaOut;
      let bpFlare = 0;
      if (rawT >= 0.63 && rawT <= 0.86) {
        bpFlare = Math.pow(Math.sin(((rawT - 0.63) / 0.23) * Math.PI), 1.35);
      } else if (!isLoop && rawT > 0.86) {
        bpFlare = 0.24 + 0.14 * Math.sin(((rawT - 0.86) / 0.14) * Math.PI);
      }
      const bpSheen = -1.4 + clamp01((rawT - 0.62) / 0.24) * 2.8;

      if (bpAlpha > 0.005 || bpEyePower > 0.005) {
        renderPantherMask(ctx, {
          cx,
          cy,
          scale,
          maskAlpha: bpAlpha,
          eyePower: bpEyePower,
          goldPower: bpGoldPower,
          rimPower: bpRimPower,
          flarePower: bpFlare,
          sheenPhase: bpSheen,
        });
      }

      // ─── Kinetic Morph Particles & High-Speed Velocity Streaks ───
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const prevT = isLoop ? (rawT - 0.008 + 1) % 1 : Math.max(0, rawT - 0.008);
      const maskSolidPeak = Math.max(imAlpha, bpAlpha);
      const restingDim = maskSolidPeak > 0.68 ? 1 - (maskSolidPeak - 0.68) * 1.4 : 1;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const curr = evaluateParticleAt(p, rawT, isLoop, cx, cy, scale);
        const alpha = Math.min(0.96, curr.alphaScale * (0.28 + 0.72 * restingDim));
        if (alpha < 0.04) continue;

        if (curr.isMovingFast) {
          const prev = evaluateParticleAt(p, prevT, isLoop, cx, cy, scale);
          const dx = curr.x - prev.x;
          const dy = curr.y - prev.y;
          if (dx * dx + dy * dy > 3) {
            ctx.strokeStyle = lerpRgbString(p.imColor, p.bpColor, curr.colorT, Math.min(0.82, alpha * 0.78));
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

      // ─── Shockwave Rings (Iron Man lock @ 0.21, Switch pulse @ 0.49, Panther lock @ 0.63) ───
      const drawShockwave = (start: number, dur: number, colorOuter: string, colorInner: string) => {
        if (rawT < start || rawT > start + dur) return;
        const wt = (rawT - start) / dur;
        const waveR = scale * (0.3 + easeOutExpo(wt) * 1.85);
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

      // Subtle high-impact flash right at the Iron Man → Black Panther switch peak (0.48–0.56)
      if (rawT >= 0.48 && rawT <= 0.56) {
        const ft = Math.sin(((rawT - 0.48) / 0.08) * Math.PI);
        const flash = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * 1.35);
        flash.addColorStop(0, `rgba(245, 243, 255, ${(ft * 0.34).toFixed(3)})`);
        flash.addColorStop(0.35, `rgba(139, 92, 246, ${(ft * 0.22).toFixed(3)})`);
        flash.addColorStop(0.65, `rgba(201, 169, 97, ${(ft * 0.10).toFixed(3)})`);
        flash.addColorStop(1, 'rgba(3, 3, 6, 0)');
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = flash;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // Cinema obsidian vignette framing edges cleanly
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
        triggerExit();
        return;
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="cinematic-intro-overlay"
          initial={{ opacity: 1 }}
          animate={{ opacity: isExiting ? 0 : 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: EXIT_FADE_MS / 1000, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[100] bg-[#030306] overflow-hidden select-none print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Iron Man to Black Panther portfolio intro"
        >
          {/* Pure full-bleed motion graphic canvas — zero text or watermarks inside */}
          <canvas
            ref={canvasRef}
            className="block w-full h-full"
            onClick={() => {
              if (mode === 'intro') triggerExit();
            }}
          />

          {/* Discreet close control (top-right) */}
          <button
            type="button"
            onClick={triggerExit}
            aria-label="Skip intro"
            className="absolute top-5 right-5 z-10 w-10 h-10 rounded-md bg-[#0A0912]/70 border border-[#2A3038] text-[#B8B5AD] hover:text-[#F5F3EE] hover:border-[#C9A961] transition-colors flex items-center justify-center backdrop-blur-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A961]"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Discreet corner controls (always subtle in loop mode, hover-reveal in intro mode) */}
          <div
            className={`absolute bottom-5 right-5 z-10 flex items-center gap-2 transition-opacity duration-200 ${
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
              onClick={triggerExit}
              className="h-9 px-3.5 rounded-md bg-[#C9A961] text-[#0F1419] hover:bg-[#D8BC79] text-xs font-sans font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A961]"
            >
              Enter
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
