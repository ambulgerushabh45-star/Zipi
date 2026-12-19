import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export default function CinematicTransition({ isOpen, onComplete }) {
  const shouldReduceMotion = useReducedMotion();
  const [phase, setPhase] = useState('letterbox-in');

  useEffect(() => {
    if (!isOpen) return;
    if (shouldReduceMotion) {
      onComplete?.();
      return;
    }

    const timeline = [
      { phase: 'letterbox-in', duration: 300 },
      { phase: 'light-leak', duration: 500 },
      { phase: 'letterbox-out', duration: 300 },
    ];

    let currentIndex = 0;
    let timeoutId = null;

    const runSequence = () => {
      if (currentIndex >= timeline.length) {
        onComplete?.();
        return;
      }
      setPhase(timeline[currentIndex].phase);
      timeoutId = setTimeout(() => {
        currentIndex++;
        runSequence();
      }, timeline[currentIndex].duration);
    };

    runSequence();

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [isOpen, shouldReduceMotion, onComplete]);

  if (!isOpen || phase === 'done') return null;

  return (
    <>
      {/* Letterbox Bars */}
      <motion.div
        className="pointer-events-none fixed inset-x-0 top-0 h-[50vh] bg-black z-[200]"
        initial={phase === 'letterbox-in' ? { y: '-100%' } : { y: 0 }}
        animate={{
          y: phase === 'letterbox-out' ? '-100%' : 0,
        }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        style={{ transformOrigin: 'top' }}
      />
      <motion.div
        className="pointer-events-none fixed inset-x-0 bottom-0 h-[50vh] bg-black z-[200]"
        initial={phase === 'letterbox-in' ? { y: '100%' } : { y: 0 }}
        animate={{
          y: phase === 'letterbox-out' ? '100%' : 0,
        }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        style={{ transformOrigin: 'bottom' }}
      />

      {/* Light Leak Sweep */}
      {phase === 'light-leak' && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-[199] overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        >
          <motion.div
            className="absolute w-[300%] h-[100%] bg-gradient-to-r from-transparent via-white/10 to-transparent -rotate-12"
            initial={{ x: '-100%' }}
            animate={{ x: '100%' }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          />
        </motion.div>
      )}
    </>
  );
}