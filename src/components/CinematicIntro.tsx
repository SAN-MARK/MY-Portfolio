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

interface CinematicIntroProps {
  isOpen: boolean;
  initialMode?: IntroMode;
  onComplete: () => void;
}

interface MorphParticle {
  startAngle: number;
  startRadius: number;
  swirlTurns: number;
  // Iron Man pixel target (normalized by mask height = 1.0)
  imX: number;
  imY: number;
  imSize: number;
  imColor: RGB;
  // Black Panther pixel target (normalized by mask height = 1.0)
  bpX: number;
  bpY: number;
  bpSize: number;
  bpColor: RGB;
  bpIsSpecial: boolean;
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

  // Pair points cleanly by polar angle around center for fluid nanotech vortex morph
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
  const particlesRef = useRef<MorphParticle[]>([]);
  const assetsRef = useRef<{ ironMan: ProcessedMaskAsset; panther: ProcessedMaskAsset } | null>(null);
  const modeRef = useRef<IntroMode>(initialMode);
  const startTimeRef = useRef<number>(0);
  const exitingRef = useRef<boolean>(false);
  const percentRef = useRef<HTMLSpanElement>(null);
  const barFillRef = useRef<HTMLDivElement>(null);
  const quoteOneRef = useRef<HTMLParagraphElement>(null);
  const quoteTwoRef = useRef<HTMLParagraphElement>(null);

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

    let cancelled = false;
    let rafId = 0;

    const drawFrame = (now: number) => {
      if (cancelled) return;
      const elapsed = Math.max(0, now - startTimeRef.current);
      const currentMode = modeRef.current;
      const isLoop = currentMode === 'loop';
      const rawT = isLoop ? (elapsed % DURATION_MS) / DURATION_MS : Math.min(1, elapsed / DURATION_MS);

      // Pure deep obsidian void canvas
      ctx.fillStyle = '#030306';
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.43;
      const baseMaskHeight = Math.min(height * 0.56, width * 0.68);
      const assets = assetsRef.current;

      // Sync bottom-center 1–100 counter, hairline progress bar, and phase quotes directly via refs (60fps, zero React re-renders)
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
        const op1 = 1 - qBlend;
        quoteOneRef.current.style.opacity = op1.toFixed(3);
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
          triggerExit();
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
          : 1.055 + easeOutExpo((rawT - 0.88) / 0.12) * 0.08;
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

      // ─── ACT 1: User's Real Iron Man Mark Helmet (Gold & Crimson Red) ───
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

      // ─── ACT 2 & 3: User's Real Black Panther Mask (Vibranium Purple & Gold) ───
      const bpAlphaIn = easeOutExpo(clamp01((rawT - 0.56) / 0.11));
      const bpAlphaOut = isLoop ? 1 - easeInCubic(clamp01((rawT - 0.86) / 0.08)) : 1;
      const bpAlpha = bpAlphaIn * bpAlphaOut;
      const bpEyePower = easeOutExpo(clamp01((rawT - 0.60) / 0.08)) * bpAlphaOut;
      const bpRimPower = clamp01((rawT - 0.53) / 0.12) * bpAlphaOut;
      let bpFlare = 0;
      if (rawT >= 0.63 && rawT <= 0.86) {
        bpFlare = Math.pow(Math.sin(((rawT - 0.63) / 0.23) * Math.PI), 1.35);
      } else if (!isLoop && rawT > 0.86) {
        bpFlare = 0.24 + 0.14 * Math.sin(((rawT - 0.86) / 0.14) * Math.PI);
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

    // Load & clean the two uploaded mask PNGs first so t=0 starts seamlessly with real pixel particles
    const targetCount = width < 640 ? 2200 : 3800;
    loadMaskAssets(targetCount)
      .then((loaded) => {
        if (cancelled) return;
        assetsRef.current = loaded;
        particlesRef.current = buildMorphParticlesFromAssets(loaded.ironMan, loaded.panther);
        startTimeRef.current = performance.now();
        exitingRef.current = false;
        setIsExiting(false);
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
          {/* Pure full-bleed motion graphic canvas */}
          <canvas
            ref={canvasRef}
            className="block w-full h-full"
            onClick={() => {
              if (mode === 'intro') triggerExit();
            }}
          />

          {/* Bottom-center 1–100 loading counter & quote */}
          <div className="pointer-events-none fixed inset-x-0 bottom-20 sm:bottom-10 z-10 flex flex-col items-center px-6 text-center">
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
