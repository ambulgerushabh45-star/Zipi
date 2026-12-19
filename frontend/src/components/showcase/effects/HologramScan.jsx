import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export default function HologramScan({
  trigger,
  isDrone = true,
  className = '',
  scanColor = 'rgba(0, 229, 255, 0.6)',
}) {
  const shouldReduceMotion = useReducedMotion();
  const [hasScanned, setHasScanned] = useState(false);
  const scanRef = useRef(null);

  useEffect(() => {
    if (shouldReduceMotion || !isDrone) return;

    if (trigger === 'open' || trigger === 'hover' || trigger === 'tap') {
      setHasScanned(true);
      const timeout = setTimeout(() => setHasScanned(false), 1200);
      return () => clearTimeout(timeout);
    }
  }, [trigger, shouldReduceMotion, isDrone]);

  if (!hasScanned || !isDrone) return null;

  return (
    <motion.div
      ref={scanRef}
      className={`pointer-events-none absolute inset-0 ${className}`}
      initial={{ y: '-120%', opacity: 0 }}
      animate={{ y: '120%', opacity: [0, 1, 0] }}
      transition={{ duration: 1.2, ease: 'easeInOut' }}
      style={{
        maskImage: 'linear-gradient(to bottom, transparent 40%, rgba(0,0,0,0.8) 50%, transparent 60%)',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent 40%, rgba(0,0,0,0.8) 50%, transparent 60%)',
      }}
    >
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(180deg, transparent 48%, ${scanColor} 50%, transparent 52%)`,
          opacity: 0.4,
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(180deg, transparent 45%, ${scanColor}80 50%, transparent 55%)`,
          opacity: 0.2,
          filter: 'blur(2px)',
        }}
      />
    </motion.div>
  );
}