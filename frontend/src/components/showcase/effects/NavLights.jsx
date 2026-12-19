import React, { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { NAV_LIGHT_POSITIONS, CONTROLLER_NAV_LIGHT_POSITIONS, PRODUCT_NAV_LIGHT_POSITIONS } from './navLightConstants';

const LIGHT_SIZES = {
  desktop: { w: 8, h: 8 },
  mobile: { w: 6, h: 6 },
};

export default function NavLights({
  isDrone = true,
  isMobile = false,
  className = '',
  productId = 'recon-raven',
}) {
  const shouldReduceMotion = useReducedMotion();
  const [blinkPhase, setBlinkPhase] = useState(0);
  const size = isMobile ? LIGHT_SIZES.mobile : LIGHT_SIZES.desktop;

  // Get the appropriate light positions for this product
  const lightPositions = PRODUCT_NAV_LIGHT_POSITIONS[productId] || NAV_LIGHT_POSITIONS;
  const isController = lightPositions === CONTROLLER_NAV_LIGHT_POSITIONS || productId === 'zipi-controller';

  useEffect(() => {
    if (shouldReduceMotion || !isDrone) return;

    const interval = setInterval(() => {
      setBlinkPhase((prev) => (prev + 1) % 4);
    }, 500);

    return () => clearInterval(interval);
  }, [shouldReduceMotion, isDrone]);

  // Common strobe/beacon state for both controller and drone
  const strobeOn = blinkPhase === 0 || blinkPhase === 2;
  const beaconOn = blinkPhase === 0;

  if (!isDrone) return null;

  // For controllers, render controller-specific lights
  if (isController) {
    return (
      <div className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden="true">
        {/* Blue accent light strip - left end */}
        <div
          className="absolute rounded-full animate-pulse"
          style={{
            left: lightPositions.leftStrip.left,
            top: lightPositions.leftStrip.top,
            width: size.w * 3,
            height: size.h,
            transform: 'translate(-50%, -50%)',
            backgroundColor: '#00e5ff',
            boxShadow: '0 0 16px 6px rgba(0, 229, 255, 0.8), 0 0 32px 12px rgba(0, 229, 255, 0.4)',
            opacity: shouldReduceMotion ? 0.6 : 1,
            animationDuration: '2s',
          }}
        />
        {/* Blue accent light strip - right end */}
        <div
          className="absolute rounded-full animate-pulse"
          style={{
            left: lightPositions.rightStrip.left,
            top: lightPositions.rightStrip.top,
            width: size.w * 3,
            height: size.h,
            transform: 'translate(-50%, -50%)',
            backgroundColor: '#00e5ff',
            boxShadow: '0 0 16px 6px rgba(0, 229, 255, 0.8), 0 0 32px 12px rgba(0, 229, 255, 0.4)',
            opacity: shouldReduceMotion ? 0.6 : 1,
            animationDuration: '2s',
            animationDelay: '0.5s',
          }}
        />
        {/* Power button indicator */}
        <div
          className="absolute rounded-full animate-pulse"
          style={{
            left: lightPositions.powerIndicator.left,
            top: lightPositions.powerIndicator.top,
            width: size.w,
            height: size.h,
            transform: 'translate(-50%, -50%)',
            backgroundColor: '#ffffff',
            boxShadow: '0 0 12px 4px rgba(255, 255, 255, 0.8), 0 0 24px 8px rgba(255, 255, 255, 0.4)',
            opacity: beaconOn ? 1 : 0.4,
            animationDuration: '2.5s',
          }}
        />
        {/* Status LED near screen */}
        <div
          className="absolute rounded-full animate-pulse"
          style={{
            left: lightPositions.statusLed.left,
            top: lightPositions.statusLed.top,
            width: size.w,
            height: size.h,
            transform: 'translate(-50%, -50%)',
            backgroundColor: '#00e5ff',
            boxShadow: '0 0 10px 3px rgba(0, 229, 255, 0.8), 0 0 20px 6px rgba(0, 229, 255, 0.4)',
            opacity: strobeOn ? 1 : 0.5,
            transition: 'opacity 50ms ease-out',
          }}
        />
      </div>
    );
  }

  // Standard drone nav lights
  return (
    <div className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden="true">
      {/* Red navigation light (port/left) */}
      <div
        className="absolute rounded-full animate-pulse"
        style={{
          left: lightPositions.red.left,
          top: lightPositions.red.top,
          width: size.w,
          height: size.h,
          transform: 'translate(-50%, -50%)',
          backgroundColor: '#ef4444',
          boxShadow: '0 0 12px 4px rgba(239, 68, 68, 0.8), 0 0 24px 8px rgba(239, 68, 68, 0.4)',
          opacity: shouldReduceMotion ? 0.6 : 1,
          animationDuration: '1.5s',
        }}
      />

      {/* Green navigation light (starboard/right) */}
      <div
        className="absolute rounded-full animate-pulse"
        style={{
          left: lightPositions.green.left,
          top: lightPositions.green.top,
          width: size.w,
          height: size.h,
          transform: 'translate(-50%, -50%)',
          backgroundColor: '#22c55e',
          boxShadow: '0 0 12px 4px rgba(34, 197, 94, 0.8), 0 0 24px 8px rgba(34, 197, 94, 0.4)',
          opacity: shouldReduceMotion ? 0.6 : 1,
          animationDuration: '1.5s',
          animationDelay: '0.75s',
        }}
      />

      {/* White strobe (rear/tail) - double flash */}
      <div
        className="absolute rounded-full"
        style={{
          left: lightPositions.strobe.left,
          top: lightPositions.strobe.top,
          width: size.w + 2,
          height: size.h + 2,
          transform: 'translate(-50%, -50%)',
          backgroundColor: '#ffffff',
          boxShadow: '0 0 16px 6px rgba(255, 255, 255, 0.9), 0 0 32px 12px rgba(255, 255, 255, 0.5)',
          opacity: strobeOn ? 1 : 0,
          transition: 'opacity 50ms ease-out',
        }}
      />

      {/* White beacon (top/body) - slow pulse */}
      <div
        className="absolute rounded-full animate-pulse"
        style={{
          left: lightPositions.beacon.left,
          top: lightPositions.beacon.top,
          width: size.w - 1,
          height: size.h - 1,
          transform: 'translate(-50%, -50%)',
          backgroundColor: '#ffffff',
          boxShadow: '0 0 10px 3px rgba(255, 255, 255, 0.7), 0 0 20px 6px rgba(255, 255, 255, 0.3)',
          opacity: beaconOn ? 1 : 0.3,
          animationDuration: '2s',
        }}
      />
    </div>
  );
}