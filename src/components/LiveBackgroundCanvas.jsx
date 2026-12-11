import React, { useEffect, useRef } from 'react';

const FIREWORK_COLORS = ['#fbbf24', '#ef4444', '#fb7185', '#f97316', '#fde047', '#38bdf8', '#c084fc'];

function createParticle(effect, width, height, randomY = false) {
  const w = Math.max(320, width);
  const h = Math.max(320, height);
  switch (effect) {
    case 'snow':
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : -12,
        r: 1.6 + Math.random() * 3.6,
        vx: -0.35 + Math.random() * 0.7,
        vy: 0.7 + Math.random() * 1.45,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.5 + Math.random() * 0.45,
      };
    case 'petals':
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : -18,
        r: 4 + Math.random() * 5,
        vx: -0.5 + Math.random() * 1.1,
        vy: 0.8 + Math.random() * 1.3,
        rot: Math.random() * Math.PI * 2,
        vRot: -0.025 + Math.random() * 0.05,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.55 + Math.random() * 0.35,
        hue: Math.random() > 0.35 ? '#fda4af' : '#fbcfe8',
      };
    case 'leaves':
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : -20,
        r: 5 + Math.random() * 6,
        vx: -0.6 + Math.random() * 1.3,
        vy: 0.9 + Math.random() * 1.3,
        rot: Math.random() * Math.PI * 2,
        vRot: -0.03 + Math.random() * 0.06,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.6 + Math.random() * 0.3,
        hue: ['#f59e0b', '#fb923c', '#ef4444', '#eab308'][Math.floor(Math.random() * 4)],
      };
    case 'lanterns':
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : h + 24,
        r: 6 + Math.random() * 8,
        vx: -0.22 + Math.random() * 0.44,
        vy: -(0.45 + Math.random() * 0.75),
        phase: Math.random() * Math.PI * 2,
        alpha: 0.55 + Math.random() * 0.4,
      };
    case 'fireflies':
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.8 + Math.random() * 2.6,
        vx: -0.4 + Math.random() * 0.8,
        vy: -0.35 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.3 + Math.random() * 0.65,
      };
    case 'rain':
      return {
        x: Math.random() * (w + 120),
        y: randomY ? Math.random() * h : -30,
        len: 14 + Math.random() * 18,
        vx: -1.4,
        vy: 8 + Math.random() * 6,
        alpha: 0.16 + Math.random() * 0.24,
      };
    case 'fireworks':
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : -18,
        r: 3.5 + Math.random() * 4.5,
        vx: -0.45 + Math.random() * 0.9,
        vy: 0.75 + Math.random() * 1.15,
        rot: Math.random() * Math.PI * 2,
        vRot: -0.025 + Math.random() * 0.05,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.55 + Math.random() * 0.35,
        hue: Math.random() > 0.45 ? '#fde047' : '#fda4af',
      };
    case 'sparkles':
    default:
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.5 + Math.random() * 3.2,
        vx: -0.25 + Math.random() * 0.5,
        vy: -(0.18 + Math.random() * 0.45),
        phase: Math.random() * Math.PI * 2,
        alpha: 0.3 + Math.random() * 0.55,
      };
  }
}

function getParticleCount(effect, width) {
  const mobileScale = width < 768 ? 0.6 : 1;
  switch (effect) {
    case 'rain':
      return Math.round(75 * mobileScale);
    case 'snow':
      return Math.round(64 * mobileScale);
    case 'petals':
    case 'leaves':
      return Math.round(32 * mobileScale);
    case 'fireworks':
      return Math.round(24 * mobileScale);
    case 'lanterns':
      return Math.round(18 * mobileScale);
    case 'fireflies':
    case 'sparkles':
      return Math.round(38 * mobileScale);
    default:
      return 0;
  }
}

function spawnFireworkBurst(width, height) {
  const cx = width * (0.15 + Math.random() * 0.7);
  const cy = height * (0.14 + Math.random() * 0.42);
  const baseColor = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
  const secondColor = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
  const count = width < 768 ? 22 : 34;
  const sparks = [];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
    const speed = 1.6 + Math.random() * 3.2;
    sparks.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      decay: 0.013 + Math.random() * 0.012,
      r: 1.5 + Math.random() * 2,
      color: i % 2 === 0 ? baseColor : secondColor,
    });
  }
  return sparks;
}

export default function LiveBackgroundCanvas({ effect = 'none', darkMode = false }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!effect || effect === 'none') return undefined;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    ) {
      return undefined;
    }

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let particles = [];
    let fireworkSparks = [];
    let nextBurstAt = 0;
    let rafId = null;
    let time = 0;

    const setupSize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = getParticleCount(effect, width);
      if (particles.length !== targetCount) {
        particles = Array.from({ length: targetCount }, () =>
          createParticle(effect, width, height, true)
        );
      }
      if (effect === 'fireworks' && fireworkSparks.length === 0) {
        fireworkSparks = spawnFireworkBurst(width, height);
        nextBurstAt = 0.9;
      }
    };

    setupSize();

    const step = () => {
      if (document.hidden) {
        rafId = null;
        return;
      }
      time += 0.016;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (effect === 'snow') {
          p.x += p.vx + Math.sin(time * 1.4 + p.phase) * 0.45;
          p.y += p.vy;
          if (p.y > height + 12) particles[i] = createParticle(effect, width, height, false);
          if (p.x < -12) p.x = width + 10;
          if (p.x > width + 12) p.x = -10;

          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = darkMode ? '#e2e8f0' : '#ffffff';
          ctx.shadowColor = 'rgba(255,255,255,0.75)';
          ctx.shadowBlur = 7;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (effect === 'petals' || effect === 'leaves' || effect === 'fireworks') {
          p.x += p.vx + Math.sin(time * 1.6 + p.phase) * 0.65;
          p.y += p.vy;
          p.rot += p.vRot;
          if (p.y > height + 20) particles[i] = createParticle(effect, width, height, false);
          if (p.x < -20) p.x = width + 16;
          if (p.x > width + 20) p.x = -16;

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.hue;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r, p.r * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (effect === 'lanterns') {
          p.x += p.vx + Math.sin(time * 0.9 + p.phase) * 0.25;
          p.y += p.vy;
          if (p.y < -30) particles[i] = createParticle(effect, width, height, false);

          const glow = 0.72 + Math.sin(time * 3 + p.phase) * 0.28;
          ctx.save();
          ctx.globalAlpha = p.alpha * glow;
          ctx.shadowColor = '#fb923c';
          ctx.shadowBlur = 18;
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.roundRect(p.x - p.r * 0.55, p.y - p.r * 0.75, p.r * 1.1, p.r * 1.45, 3);
          ctx.fill();
          ctx.fillStyle = '#fef3c7';
          ctx.beginPath();
          ctx.arc(p.x, p.y + p.r * 0.25, p.r * 0.28, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (effect === 'fireflies' || effect === 'sparkles') {
          p.x += p.vx + Math.sin(time * 1.2 + p.phase) * 0.22;
          p.y += p.vy + Math.cos(time * 1.1 + p.phase) * 0.18;
          if (p.y < -15) p.y = height + 12;
          if (p.y > height + 15) p.y = -12;
          if (p.x < -15) p.x = width + 12;
          if (p.x > width + 15) p.x = -12;

          const pulse = 0.45 + 0.55 * Math.sin(time * 2.5 + p.phase);
          ctx.save();
          ctx.globalAlpha = p.alpha * pulse;
          const color =
            effect === 'fireflies'
              ? darkMode
                ? '#fde047'
                : '#fbbf24'
              : darkMode
                ? '#e0e7ff'
                : '#ffffff';
          ctx.fillStyle = color;
          ctx.shadowColor = color;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (effect === 'rain') {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y > height + 30) particles[i] = createParticle(effect, width, height, false);

          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.strokeStyle = darkMode ? '#93c5fd' : '#38bdf8';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.vx * 1.8, p.y + p.len);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (effect === 'fireworks') {
        if (time >= nextBurstAt) {
          fireworkSparks.push(...spawnFireworkBurst(width, height));
          nextBurstAt = time + 1.0 + Math.random() * 1.1;
        }
        const remaining = [];
        for (let i = 0; i < fireworkSparks.length; i++) {
          const s = fireworkSparks[i];
          const prevX = s.x;
          const prevY = s.y;
          s.vx *= 0.985;
          s.vy = s.vy * 0.985 + 0.045;
          s.x += s.vx;
          s.y += s.vy;
          s.life -= s.decay;
          if (s.life <= 0) continue;

          ctx.save();
          ctx.globalAlpha = Math.max(0, s.life * 0.92);
          ctx.strokeStyle = s.color;
          ctx.fillStyle = s.color;
          ctx.shadowColor = s.color;
          ctx.shadowBlur = 10;
          ctx.lineWidth = s.r * 0.9;
          ctx.beginPath();
          ctx.moveTo(prevX, prevY);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r * 0.65, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          remaining.push(s);
        }
        fireworkSparks = remaining;
      }

      rafId = window.requestAnimationFrame(step);
    };

    const startLoop = () => {
      if (!rafId && !document.hidden) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else {
        startLoop();
      }
    };

    window.addEventListener('resize', setupSize);
    document.addEventListener('visibilitychange', onVisibility);
    startLoop();

    return () => {
      window.removeEventListener('resize', setupSize);
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [effect, darkMode]);

  if (!effect || effect === 'none') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
