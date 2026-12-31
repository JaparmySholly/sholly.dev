import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';

export interface FireworksCanvasHandle {
  triggerOpeningSalvo: () => void;
  burstAt: (clientX: number, clientY: number, scale?: number) => void;
  triggerFinale: () => void;
}

interface FireworksCanvasProps {
  mode: 'opening' | 'celebration';
  reducedMotion: boolean;
  onBurst?: () => void;
}

interface StarParticle {
  x: number;
  y: number;
  radius: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
  twinkleSpeed: number;
  hue: string;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  trail: Array<{ x: number; y: number }>;
  scale: number;
}

interface Spark {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  gravity: number;
  drag: number;
  size: number;
  color: string;
  shimmer: boolean;
  phase: number;
}

interface BurstFlash {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

const GOLD_PALETTE = [
  '#F9E8B2', // luminous champagne
  '#E6C77A', // metallic champagne gold
  '#D4AF37', // classic warm gold
  '#FFF5D6', // warm ivory highlight
  '#C9973E', // antique burnished gold
  '#F3D98B', // soft starlight gold
];

const STAR_COLORS = ['#F5E4B3', '#D4AF37', '#FFF8E7', '#C8A252'];

const FireworksCanvas = forwardRef<FireworksCanvasHandle, FireworksCanvasProps>(
  function FireworksCanvas({ mode, reducedMotion, onBurst }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const modeRef = useRef(mode);
    const reducedMotionRef = useRef(reducedMotion);
    const onBurstRef = useRef(onBurst);

    modeRef.current = mode;
    reducedMotionRef.current = reducedMotion;
    onBurstRef.current = onBurst;

    const rocketsRef = useRef<Rocket[]>([]);
    const sparksRef = useRef<Spark[]>([]);
    const flashesRef = useRef<BurstFlash[]>([]);
    const starsRef = useRef<StarParticle[]>([]);
    const timeoutsRef = useRef<number[]>([]);

    const spawnBurst = (x: number, y: number, scale = 1) => {
      if (reducedMotionRef.current) return;
      const width = window.innerWidth;
      const isMobile = width < 640;
      const maxSparks = isMobile ? 240 : 480;

      // Trim oldest sparks if approaching cap so rapid taps stay 60fps
      if (sparksRef.current.length > maxSparks - 60) {
        sparksRef.current.splice(0, Math.min(80, sparksRef.current.length));
      }

      const baseCount = isMobile ? 42 : 68;
      const count = Math.round(baseCount * scale);
      const isWillow = Math.random() > 0.42;

      flashesRef.current.push({
        x,
        y,
        radius: 6,
        maxRadius: (isMobile ? 54 : 84) * scale,
        alpha: 0.42,
      });

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
        const speedVariance = isWillow
          ? 0.45 + Math.random() * 0.85
          : 0.65 + Math.random() * 0.55;
        const speed = (isMobile ? 2.2 : 3.1) * scale * speedVariance;
        const color =
          GOLD_PALETTE[Math.floor(Math.random() * GOLD_PALETTE.length)];

        sparksRef.current.push({
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 0.95 + Math.random() * 0.05,
          decay: isWillow
            ? 0.009 + Math.random() * 0.007
            : 0.013 + Math.random() * 0.009,
          gravity: isWillow ? 0.038 : 0.028,
          drag: isWillow ? 0.978 : 0.968,
          size: (isMobile ? 1.25 : 1.55) + Math.random() * 1.1,
          color,
          shimmer: Math.random() > 0.35,
          phase: Math.random() * Math.PI * 2,
        });
      }

      // Inner warm ivory-gold core ring for depth
      const innerCount = Math.round((isMobile ? 14 : 22) * scale);
      for (let i = 0; i < innerCount; i++) {
        const angle = (Math.PI * 2 * i) / innerCount + Math.random() * 0.2;
        const speed = (0.7 + Math.random() * 0.7) * scale;
        sparksRef.current.push({
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 0.9,
          decay: 0.018 + Math.random() * 0.01,
          gravity: 0.02,
          drag: 0.96,
          size: 1.2 + Math.random() * 0.8,
          color: '#FFF7DF',
          shimmer: true,
          phase: Math.random() * Math.PI * 2,
        });
      }

      onBurstRef.current?.();
    };

    const launchRocket = (targetX?: number, targetY?: number, scale = 1) => {
      if (reducedMotionRef.current) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const tx = targetX ?? w * (0.16 + Math.random() * 0.68);
      const ty = targetY ?? h * (0.14 + Math.random() * 0.32);
      const startX = tx + (Math.random() - 0.5) * Math.min(110, w * 0.14);
      const startY = h + 12;
      const flightFrames = 36 + Math.random() * 14;
      const vx = (tx - startX) / flightFrames;
      const vy = (ty - startY) / flightFrames;

      rocketsRef.current.push({
        x: startX,
        y: startY,
        vx,
        vy,
        targetY: ty,
        trail: [],
        scale,
      });
    };

    useImperativeHandle(ref, () => ({
      triggerOpeningSalvo: () => {
        if (reducedMotionRef.current) return;
        const w = window.innerWidth;
        const h = window.innerHeight;
        const points = [
          { x: w * 0.5, y: h * 0.28, delay: 0, scale: 1.25 },
          { x: w * 0.26, y: h * 0.34, delay: 220, scale: 1.0 },
          { x: w * 0.74, y: h * 0.32, delay: 420, scale: 1.05 },
          { x: w * 0.42, y: h * 0.2, delay: 740, scale: 1.1 },
          { x: w * 0.62, y: h * 0.24, delay: 980, scale: 0.95 },
        ];
        points.forEach((pt) => {
          const id = window.setTimeout(() => {
            spawnBurst(pt.x, pt.y, pt.scale);
          }, pt.delay);
          timeoutsRef.current.push(id);
        });
      },
      burstAt: (clientX: number, clientY: number, scale = 1.0) => {
        spawnBurst(clientX, clientY, scale);
      },
      triggerFinale: () => {
        if (reducedMotionRef.current) return;
        const w = window.innerWidth;
        const h = window.innerHeight;
        [0, 260, 520, 820].forEach((delay, idx) => {
          const id = window.setTimeout(() => {
            const x = w * (0.2 + idx * 0.2 + (Math.random() - 0.5) * 0.08);
            const y = h * (0.18 + Math.random() * 0.24);
            spawnBurst(x, y, 1.05);
          }, delay);
          timeoutsRef.current.push(id);
        });
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) return;

      let width = window.innerWidth;
      let height = window.innerHeight;
      let dpr = Math.min(window.devicePixelRatio || 1, 2);

      const initStars = () => {
        const isMobile = width < 640;
        const count = isMobile ? 38 : 72;
        const nextStars: StarParticle[] = [];
        for (let i = 0; i < count; i++) {
          nextStars.push({
            x: Math.random() * width,
            y: Math.random() * height,
            radius: 0.6 + Math.random() * 1.65,
            vy: -(0.08 + Math.random() * 0.24),
            vx: (Math.random() - 0.5) * 0.14,
            alpha: 0.15 + Math.random() * 0.5,
            phase: Math.random() * Math.PI * 2,
            twinkleSpeed: 0.01 + Math.random() * 0.02,
            hue: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
          });
        }
        starsRef.current = nextStars;
      };

      const drawStaticBackdrop = () => {
        ctx.clearRect(0, 0, width, height);
        // Subtle distant atmospheric golden horizon glow
        const horizonGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.85,
          10,
          width * 0.5,
          height * 0.85,
          Math.max(width, height) * 0.65
        );
        horizonGrad.addColorStop(0, 'rgba(212, 175, 55, 0.075)');
        horizonGrad.addColorStop(0.5, 'rgba(184, 138, 56, 0.025)');
        horizonGrad.addColorStop(1, 'rgba(5, 5, 8, 0)');
        ctx.fillStyle = horizonGrad;
        ctx.fillRect(0, 0, width, height);

        for (const star of starsRef.current) {
          ctx.beginPath();
          ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
          ctx.fillStyle = star.hue;
          ctx.globalAlpha = star.alpha * 0.75;
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      };

      const resize = () => {
        width = window.innerWidth;
        height = window.innerHeight;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        initStars();
        if (reducedMotionRef.current) {
          drawStaticBackdrop();
        }
      };

      resize();
      window.addEventListener('resize', resize);

      if (reducedMotion) {
        return () => {
          window.removeEventListener('resize', resize);
        };
      }

      let rafId = 0;
      let lastAutoLaunch = performance.now();
      let nextAutoInterval = 3400;

      const tick = (now: number) => {
        rafId = window.requestAnimationFrame(tick);
        if (document.hidden) return;

        // Soft trail persistence using destination-out fade keeps midnight background transparent & crisp
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'source-over';

        // Floating golden dust / bokeh particles
        for (const star of starsRef.current) {
          star.x += star.vx;
          star.y += star.vy;
          star.phase += star.twinkleSpeed;

          if (star.y < -8) {
            star.y = height + 8;
            star.x = Math.random() * width;
          }
          if (star.x < -8) star.x = width + 8;
          if (star.x > width + 8) star.x = -8;

          const twinkle = 0.55 + 0.45 * Math.sin(star.phase);
          ctx.beginPath();
          ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
          ctx.fillStyle = star.hue;
          ctx.globalAlpha = star.alpha * twinkle;
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Ambient periodic fireworks in celebration mode
        if (
          modeRef.current === 'celebration' &&
          now - lastAutoLaunch > nextAutoInterval
        ) {
          lastAutoLaunch = now;
          nextAutoInterval = 3600 + Math.random() * 2600;
          launchRocket(undefined, undefined, 0.85 + Math.random() * 0.25);
        }

        // Update rockets
        ctx.globalCompositeOperation = 'lighter';
        for (let i = rocketsRef.current.length - 1; i >= 0; i--) {
          const r = rocketsRef.current[i];
          r.trail.push({ x: r.x, y: r.y });
          if (r.trail.length > 9) r.trail.shift();

          r.x += r.vx;
          r.y += r.vy;

          // Draw slender golden ascent trail
          if (r.trail.length > 1) {
            ctx.beginPath();
            ctx.moveTo(r.trail[0].x, r.trail[0].y);
            for (let t = 1; t < r.trail.length; t++) {
              ctx.lineTo(r.trail[t].x, r.trail[t].y);
            }
            ctx.strokeStyle = 'rgba(245, 222, 156, 0.55)';
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }

          ctx.beginPath();
          ctx.arc(r.x, r.y, 1.8, 0, Math.PI * 2);
          ctx.fillStyle = '#FFF5D6';
          ctx.fill();

          if (r.y <= r.targetY) {
            spawnBurst(r.x, r.y, r.scale);
            rocketsRef.current.splice(i, 1);
          }
        }

        // Update subtle burst flashes
        for (let i = flashesRef.current.length - 1; i >= 0; i--) {
          const f = flashesRef.current[i];
          f.radius += (f.maxRadius - f.radius) * 0.16;
          f.alpha *= 0.88;

          const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius);
          grad.addColorStop(0, `rgba(255, 244, 210, ${f.alpha})`);
          grad.addColorStop(0.45, `rgba(212, 175, 55, ${f.alpha * 0.45})`);
          grad.addColorStop(1, 'rgba(212, 175, 55, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
          ctx.fill();

          if (f.alpha < 0.015) {
            flashesRef.current.splice(i, 1);
          }
        }

        // Update firework sparks
        for (let i = sparksRef.current.length - 1; i >= 0; i--) {
          const s = sparksRef.current[i];
          s.prevX = s.x;
          s.prevY = s.y;
          s.vx *= s.drag;
          s.vy = s.vy * s.drag + s.gravity;
          s.x += s.vx;
          s.y += s.vy;
          s.alpha -= s.decay;
          s.phase += 0.25;

          if (s.alpha <= 0.01) {
            sparksRef.current.splice(i, 1);
            continue;
          }

          const flicker = s.shimmer
            ? 0.65 + 0.35 * Math.sin(s.phase)
            : 1;
          const drawAlpha = Math.max(0, Math.min(1, s.alpha * flicker));

          ctx.strokeStyle = s.color;
          ctx.globalAlpha = drawAlpha * 0.72;
          ctx.lineWidth = s.size * 0.85;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s.prevX, s.prevY);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();

          ctx.fillStyle = s.color;
          ctx.globalAlpha = drawAlpha;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      };

      rafId = window.requestAnimationFrame(tick);

      return () => {
        window.cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
        timeoutsRef.current.forEach((id) => window.clearTimeout(id));
        timeoutsRef.current = [];
      };
    }, [reducedMotion]);

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 h-full w-full"
      />
    );
  }
);

export default FireworksCanvas;
