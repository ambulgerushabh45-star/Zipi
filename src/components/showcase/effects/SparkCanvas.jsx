import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useReducedMotion } from 'framer-motion';

const MAX_PARTICLES_DESKTOP = 40;
const MAX_PARTICLES_MOBILE = 16;

export default function SparkCanvas({
  isDrone = true,
  isMobile = false,
  isVisible = true,
  className = '',
}) {
  const shouldReduceMotion = useReducedMotion();
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const particlesRef = useRef([]);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  const maxParticles = isMobile ? MAX_PARTICLES_MOBILE : MAX_PARTICLES_DESKTOP;

  const spawnParticle = (width, height) => {
    const side = Math.floor(Math.random() * 4);
    let x, y, vx, vy;

    switch (side) {
      case 0: // top
        x = Math.random() * width;
        y = -10;
        vx = (Math.random() - 0.5) * 0.8;
        vy = Math.random() * 1.5 + 0.5;
        break;
      case 1: // right
        x = width + 10;
        y = Math.random() * height;
        vx = -(Math.random() * 1.5 + 0.5);
        vy = (Math.random() - 0.5) * 0.8;
        break;
      case 2: // bottom
        x = Math.random() * width;
        y = height + 10;
        vx = (Math.random() - 0.5) * 0.8;
        vy = -(Math.random() * 1.5 + 0.5);
        break;
      default: // left
        x = -10;
        y = Math.random() * height;
        vx = Math.random() * 1.5 + 0.5;
        vy = (Math.random() - 0.5) * 0.8;
    }

    const colors = [
      'rgba(255, 180, 0, 0.9)',
      'rgba(255, 140, 0, 0.8)',
      'rgba(255, 200, 50, 0.9)',
      'rgba(255, 255, 255, 0.6)',
    ];

    return {
      x,
      y,
      vx,
      vy,
      life: 0,
      maxLife: Math.random() * 60 + 40,
      size: Math.random() * 2 + 1,
      color: colors[Math.floor(Math.random() * colors.length)],
    };
  };

  const updateParticles = useCallback(() => {
    particlesRef.current = particlesRef.current
      .map((p) => ({
        ...p,
        x: p.x + p.vx,
        y: p.y + p.vy,
        vy: p.vy + 0.02,
        life: p.life + 1,
      }))
      .filter((p) => p.life < p.maxLife && p.x > -20 && p.x < (dimensions.width + 20) && p.y > -20 && p.y < (dimensions.height + 20));

    if (particlesRef.current.length < maxParticles && Math.random() < 0.15) {
      particlesRef.current.push(spawnParticle(dimensions.width, dimensions.height));
    }
  }, [dimensions, maxParticles]);

  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, dimensions.width, dimensions.height);

    particlesRef.current.forEach((p) => {
      const alpha = 1 - p.life / p.maxLife;
      ctx.globalAlpha = alpha * 0.8;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.5, p.size * alpha), 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.globalAlpha = 1;
  }, [dimensions]);

  const animate = useCallback(() => {
    if (!isVisible || shouldReduceMotion) {
      animationRef.current = requestAnimationFrame(animate);
      return;
    }

    updateParticles();
    render();
    animationRef.current = requestAnimationFrame(animate);
  }, [isVisible, shouldReduceMotion, updateParticles, render]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        canvas.width = width * window.devicePixelRatio;
        canvas.height = height * window.devicePixelRatio;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        setDimensions({ width, height });
      }
    });

    resizeObserver.observe(canvas);
    animate();

    return () => {
      resizeObserver.disconnect();
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [isVisible, shouldReduceMotion, animate]);

  if (!isDrone || isMobile) return null;

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none absolute inset-0 ${className}`}
      aria-hidden="true"
      style={{ opacity: 0.6 }}
    />
  );
}