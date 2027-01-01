import { useEffect, useRef } from 'react';
import { party } from '../../config/party.config';

/** Slow gold flecks. Rests when off screen, and never runs under reduced motion. */
export function GoldDust({ maxRatio = 2 }: { maxRatio?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !party.effects.goldParticles || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let width = 0, height = 0, frame = 0, last = 0;
    const make = (anywhere: boolean) => ({
      x: Math.random() * width, y: anywhere ? Math.random() * height : -6,
      r: 0.7 + Math.random() * 1.5, speed: 9 + Math.random() * 16,
      sway: Math.random() * 6.3, turn: 0.5 + Math.random() * 1.1,
    });
    let flecks: ReturnType<typeof make>[] = [];
    const resize = () => {
      const ratio = Math.min(devicePixelRatio, maxRatio);
      ({ clientWidth: width, clientHeight: height } = canvas);
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      flecks = Array.from({ length: Math.min(60, Math.round((width * height) / 17000)) }, () => make(true));
    };
    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#e8cf9c';
      flecks.forEach((f, i) => {
        f.y += f.speed * dt;
        f.sway += f.turn * dt;
        if (f.y > height + 6) flecks[i] = make(false);
        // Turning edge-on dims a fleck, the way foil catches light.
        ctx.globalAlpha = 0.2 + 0.6 * Math.abs(Math.sin(f.sway));
        ctx.beginPath();
        ctx.ellipse(f.x + Math.sin(f.sway) * 9, f.y, f.r, f.r * (0.35 + 0.65 * Math.abs(Math.cos(f.sway))), f.sway, 0, 6.3);
        ctx.fill();
      });
      frame = requestAnimationFrame(draw);
    };
    const resized = new ResizeObserver(resize);
    resized.observe(canvas);
    const visible = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) { last = performance.now(); frame = requestAnimationFrame(draw); }
    });
    visible.observe(canvas);
    return () => { cancelAnimationFrame(frame); resized.disconnect(); visible.disconnect(); };
  }, [maxRatio]);
  return <canvas ref={ref} className="gold-dust" aria-hidden="true" />;
}
