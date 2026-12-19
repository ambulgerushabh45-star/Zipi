import { useEffect, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';

/**
 * Desktop-only subtle cyan HUD glow cursor.
 * Disabled automatically on coarse/touch pointers and when prefers-reduced-motion is set.
 */
export default function GlowCursor() {
  const shouldReduceMotion = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);

  const rawX = useMotionValue(-200);
  const rawY = useMotionValue(-200);
  const x = useSpring(rawX, { stiffness: 320, damping: 28, mass: 0.4 });
  const y = useSpring(rawY, { stiffness: 320, damping: 28, mass: 0.4 });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const pointerQuery = window.matchMedia('(pointer: fine)');
    const updateEnabled = () => {
      setEnabled(pointerQuery.matches && window.innerWidth >= 1024 && !shouldReduceMotion);
    };

    updateEnabled();
    window.addEventListener('resize', updateEnabled);
    pointerQuery.addEventListener('change', updateEnabled);
    return () => {
      window.removeEventListener('resize', updateEnabled);
      pointerQuery.removeEventListener('change', updateEnabled);
    };
  }, [shouldReduceMotion]);

  useEffect(() => {
    if (!enabled) return;

    const handleMove = (e) => {
      rawX.set(e.clientX);
      rawY.set(e.clientY);
      setVisible(true);
    };
    const handleLeave = () => setVisible(false);

    window.addEventListener('pointermove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);

    return () => {
      window.removeEventListener('pointermove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, [enabled, rawX, rawY]);

  if (!enabled) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ x, y, translateX: '-50%', translateY: '-50%' }}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: 0.2 }}
      className="pointer-events-none fixed top-0 left-0 z-[9998] h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(0,200,232,0.13)_0%,rgba(85,168,255,0.05)_42%,transparent_72%)] blur-xl"
    />
  );
}
