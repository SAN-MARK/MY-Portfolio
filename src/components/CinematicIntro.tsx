import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Repeat, RotateCcw, X } from 'lucide-react';
import { renderPantherMask, sampleMaskTargets, TargetPoint } from './pantherMaskGeometry';

export type IntroMode = 'intro' | 'loop';

interface CinematicIntroProps {
  isOpen: boolean;
  initialMode?: IntroMode;
  onComplete: () => void;
}

interface KineticParticle {
  target: TargetPoint;
  startAngle: number;
  startRadius: number;
  swirlTurns: number;
  stagger: number;
  speedJitter: number;
  driftPhase: number;
  color: string;
  trailColor: string;
}

const LOOP_MS = 1200; // Ultra-fast 1.2-second seamless motion graphic cycle
const EXIT_FADE_MS = 320;

// Smooth easing helpers for high-contrast kinetic snap
function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutExpo(x: number): number {
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

function easeInCubic(x: number): number {
  return x * x * x;
}

function easeOutQuint(x: number): number {
  return 1 - Math.pow(1 - x, 5);
}

function buildParticles(count: number): KineticParticle[] {
  const targets = sampleMaskTargets(count);
  const purplePalette = ['#8B5CF6', '#7C3AED', '#A78BFA', '#6D28D9'];

  return targets.map((target, idx) => {
    const baseAngle = Math.atan2(target.ny, target.nx);
    const dir = idx % 2 === 0 ? 1 : -1;
    const isEye = target.kind === 'eye';
    const isGold = target.kind === 'gold';

    let color = purplePalette[idx % purplePalette.length];
    let trailColor = 'rgba(139, 92, 246, 0.55)';
    if (isEye) {
      color = idx % 3 === 0 ? '#F5F3FF' : '#C4B5FD';
      trailColor = 'rgba(167, 139, 250, 0.85)';
    } else if (isGold) {
      color = idx % 2 === 0 ? '#E5C77B' : '#C9A961';
      trailColor = 'rgba(201, 169, 97, 0.6)';
    } else if (target.kind === 'violet') {
      color = idx % 2 === 0 ? '#7C3AED' : '#8B5CF6';
      trailColor = 'rgba(124, 58, 237, 0.5)';
    }

    return {
      target,
      startAngle: baseAngle + dir * (1.2 + Math.random() * 1.9),
      startRadius: 1.55 + Math.random() * 2.1,
      swirlTurns: dir * (0.9 + Math.random() * 1.65),
      stagger: Math.random() * 0.14,
      speedJitter: 0.92 + Math.random() * 0.16,
      driftPhase: Math.random() * Math.PI * 2,
      color,
      trailColor,
    };
  });
}

export const CinematicIntro: React.FC<CinematicIntroProps> = ({
  isOpen,
  initialMode = 'intro',
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<KineticParticle[]>([]);
  const modeRef = useRef<IntroMode>(initialMode);
  const startTimeRef = useRef<number>(0);
  const exitingRef = useRef<boolean>(false);

  const [mode, setMode] = useState<IntroMode>(initialMode);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    modeRef.current = initialMode;
  }, [initialMode, isOpen]);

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

    // Responsive particle density tuned for 60fps across desktop & mobile
    const targetCount = width < 640 ? 2100 : 3800;
    if (particlesRef.current.length !== targetCount) {
      particlesRef.current = buildParticles(targetCount);
    }
    const particles = particlesRef.current;

    startTimeRef.current = performance.now();
    exitingRef.current = false;
    setIsExiting(false);

    let rafId = 0;

    const drawFrame = (now: number) => {
      const elapsed = Math.max(0, now - startTimeRef.current);
      const currentMode = modeRef.current;

      // Normalized 1.2s loop phase
      const rawT = currentMode === 'loop' ? (elapsed % LOOP_MS) / LOOP_MS : Math.min(1, elapsed / LOOP_MS);

      // Pure deep obsidian void background
      ctx.fillStyle = '#030306';
      ctx.fillRect(0, 0, width, height);

      // Subtle atmospheric center vignette glow
      const cx = width * 0.5;
      const cy = height * 0.5;
      const baseScale = Math.min(width, height) * (width < 640 ? 0.36 : 0.34);

      if (prefersReducedMotion) {
        renderPantherMask(ctx, {
          cx,
          cy,
          scale: baseScale,
          maskAlpha: 1,
          eyePower: 0.95,
          goldPower: 0.9,
          rimPower: 0.85,
          flarePower: 0.55,
          sheenPhase: 0,
        });
        if (currentMode === 'intro' && elapsed >= LOOP_MS) {
          triggerExit();
          return;
        }
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      // Compute timeline channels across 1.2-second seamless curve
      // 0.00–0.46: Kinetic swirling convergence
      // 0.46–0.78: Metallic lock, glowing eyes, gold triangles, anamorphic flare
      // 0.78–1.00: Seamless dispersion back to orbit (loop mode) OR peak hold into dissolve (intro mode)
      const isLoop = currentMode === 'loop';

      const gatherPhase = clamp01(rawT / 0.46);
      const dispersePhase = isLoop ? clamp01((rawT - 0.78) / 0.22) : 0;

      // Camera punch zoom for high-impact fast-paced feel (seamless back to 0.9 at t=1 in loop mode)
      const cameraPunch = isLoop
        ? rawT < 0.46
          ? 0.9 + easeOutExpo(rawT / 0.46) * 0.12
          : rawT < 0.78
            ? 1.02 + Math.sin(((rawT - 0.46) / 0.32) * Math.PI) * 0.04
            : 1.02 - easeInCubic((rawT - 0.78) / 0.22) * 0.12
        : rawT < 0.5
          ? 0.9 + easeOutExpo(rawT / 0.5) * 0.1
          : 1.0 + easeOutQuint((rawT - 0.5) / 0.5) * 0.065;
      const scale = baseScale * cameraPunch;

      // Subtle ambient radial violet mist pulsing on convergence peak
      const mistPower = isLoop
        ? Math.sin(rawT * Math.PI) * 0.44
        : clamp01(rawT * 1.8) * 0.45;
      const mist = ctx.createRadialGradient(cx, cy, scale * 0.05, cx, cy, Math.max(width, height) * 0.62);
      mist.addColorStop(0, `rgba(124, 58, 237, ${mistPower * 0.28})`);
      mist.addColorStop(0.35, `rgba(139, 92, 246, ${mistPower * 0.11})`);
      mist.addColorStop(1, 'rgba(3, 3, 6, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, 0, width, height);

      // Mask materialization curves
      const maskRevealIn = clamp01((rawT - 0.30) / 0.24);
      const maskRevealOut = isLoop ? 1 - easeInCubic(clamp01((rawT - 0.76) / 0.18)) : 1;
      const maskAlpha = easeOutExpo(maskRevealIn) * maskRevealOut;

      const eyeRevealIn = clamp01((rawT - 0.38) / 0.14);
      const eyePower = easeOutExpo(eyeRevealIn) * maskRevealOut;

      const goldRevealIn = clamp01((rawT - 0.42) / 0.18);
      const goldPower = easeOutExpo(goldRevealIn) * maskRevealOut;

      const rimPower = clamp01((rawT - 0.22) / 0.28) * maskRevealOut;

      // Sharp horizontal anamorphic flare flash around peak lock (0.50–0.74)
      let flarePower = 0;
      if (rawT >= 0.46 && rawT <= 0.80) {
        const ft = (rawT - 0.46) / 0.34;
        flarePower = Math.sin(ft * Math.PI);
        flarePower = Math.pow(flarePower, 1.35);
      } else if (!isLoop && rawT > 0.80) {
        flarePower = 0.28 + 0.15 * Math.sin((rawT - 0.8) * Math.PI * 2);
      }

      // Specular metallic light sweep across armor plates
      const sheenPhase = rawT < 0.42 ? -1.4 : -1.4 + clamp01((rawT - 0.42) / 0.42) * 2.8;

      // Render sculpted metallic mask beneath the foreground kinetic particles
      renderPantherMask(ctx, {
        cx,
        cy,
        scale,
        maskAlpha,
        eyePower,
        goldPower,
        rimPower,
        flarePower: flarePower * 0.9,
        sheenPhase,
      });

      // Render swirling kinetic vibranium purple & gold sand particles with velocity streaks
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const prevT = isLoop ? (rawT - 0.022 + 1) % 1 : Math.max(0, rawT - 0.022);
      const prevGather = clamp01(prevT / 0.46);
      const prevDisperse = isLoop ? clamp01((prevT - 0.78) / 0.22) : 0;

      // Particle visibility stays strong during swirl & dispersion, crisp sparkling shell on lock
      const lockDim = maskAlpha > 0.65 ? 1 - (maskAlpha - 0.65) * 1.45 : 1;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const tLocal = clamp01((gatherPhase - p.stagger) / (1 - p.stagger));
        const easeIn = easeOutExpo(tLocal);
        const easeOut = easeInCubic(dispersePhase);

        // Mathematically seamless orbital path: t=0 and t=1 evaluate identically
        const orbitBlend = isLoop ? Math.max(1 - easeIn, easeOut) : 1 - easeIn;
        const targetX = cx + p.target.nx * scale;
        const targetY = cy + p.target.ny * scale;

        const orbitAngle = p.startAngle + p.swirlTurns * orbitBlend;
        const orbitRad = scale * p.startRadius * Math.pow(orbitBlend, 0.82);

        const x =
          targetX * (1 - orbitBlend) +
          (cx + Math.cos(orbitAngle) * orbitRad) * orbitBlend +
          Math.sin(rawT * Math.PI * 2 + p.driftPhase) * (1 - orbitBlend) * scale * 0.006;
        const y =
          targetY * (1 - orbitBlend) +
          (cy + Math.sin(orbitAngle) * orbitRad) * orbitBlend +
          Math.cos(rawT * Math.PI * 2 + p.driftPhase) * (1 - orbitBlend) * scale * 0.006;

        // Previous frame position for razor-sharp high-speed motion blur streaks
        const ptLocal = clamp01((prevGather - p.stagger) / (1 - p.stagger));
        const pEaseIn = easeOutExpo(ptLocal);
        const pEaseOut = easeInCubic(prevDisperse);
        const pOrbitBlend = isLoop ? Math.max(1 - pEaseIn, pEaseOut) : 1 - pEaseIn;
        const pOrbitAngle = p.startAngle + p.swirlTurns * pOrbitBlend;
        const pOrbitRad = scale * p.startRadius * Math.pow(pOrbitBlend, 0.82);

        const px = targetX * (1 - pOrbitBlend) + (cx + Math.cos(pOrbitAngle) * pOrbitRad) * pOrbitBlend;
        const py = targetY * (1 - pOrbitBlend) + (cy + Math.sin(pOrbitAngle) * pOrbitRad) * pOrbitBlend;

        const alphaBase =
          p.target.kind === 'eye'
            ? 0.96
            : p.target.kind === 'gold'
              ? 0.85
              : 0.78;
        const alpha = alphaBase * (0.28 + 0.72 * Math.max(orbitBlend, lockDim));
        if (alpha < 0.04) continue;

        const dx = x - px;
        const dy = y - py;
        const speedSq = dx * dx + dy * dy;

        if (speedSq > 4 && orbitBlend > 0.04) {
          ctx.strokeStyle = p.trailColor;
          ctx.globalAlpha = Math.min(0.85, alpha * 0.75);
          ctx.lineWidth = p.target.size * 0.9;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(x, y);
          ctx.stroke();
        }

        ctx.fillStyle = p.color;
        ctx.globalAlpha = alpha;
        const r = p.target.size * (0.85 + orbitBlend * 0.55);
        ctx.fillRect(x - r * 0.5, y - r * 0.5, r, r);
      }

      ctx.restore();

      // Razor shockwave ring right as the mask locks into metallic solid form (0.44–0.70)
      if (rawT >= 0.44 && rawT <= 0.72) {
        const wt = (rawT - 0.44) / 0.28;
        const waveR = scale * (0.35 + easeOutExpo(wt) * 1.65);
        const waveAlpha = (1 - wt) * 0.42;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.strokeStyle = `rgba(139, 92, 246, ${waveAlpha})`;
        ctx.lineWidth = Math.max(1, (1 - wt) * 3.5);
        ctx.beginPath();
        ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(201, 169, 97, ${waveAlpha * 0.55})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, waveR * 0.94, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Subtle high-contrast optical vignette keeping obsidian edges pure black
      const vig = ctx.createRadialGradient(
        cx,
        cy,
        Math.min(width, height) * 0.3,
        cx,
        cy,
        Math.max(width, height) * 0.78
      );
      vig.addColorStop(0, 'rgba(3, 3, 6, 0)');
      vig.addColorStop(1, 'rgba(2, 2, 4, 0.72)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);

      if (currentMode === 'intro' && elapsed >= LOOP_MS) {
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
          aria-label="Portfolio intro motion graphic"
        >
          {/* Full-bleed motion graphic canvas — zero text or watermarks inside the frame */}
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
            aria-label="Close intro"
            className="absolute top-5 right-5 z-10 w-10 h-10 rounded-md bg-[#0A0912]/70 border border-[#2A3038] text-[#B8B5AD] hover:text-[#F5F3EE] hover:border-[#8B5CF6] transition-colors flex items-center justify-center backdrop-blur-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Discreet playback controls tucked at bottom-right (only visible in loop mode or on hover) */}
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
              {mode === 'loop' ? <Repeat className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{mode === 'loop' ? 'Looping' : 'Loop'}</span>
            </button>

            <button
              type="button"
              onClick={handleReplay}
              aria-label="Replay intro"
              className="h-9 px-3 rounded-md bg-[#0A0912]/75 border border-[#2A3038] text-xs font-sans font-medium text-[#B8B5AD] hover:text-[#F5F3EE] hover:border-[#C9A961] transition-colors flex items-center gap-1.5 backdrop-blur-sm cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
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
