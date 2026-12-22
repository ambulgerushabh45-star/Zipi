import { useReducedMotion } from 'framer-motion';
import useDeviceProfile from './useDeviceProfile';

/**
 * True when decorative motion/effects should be disabled:
 * prefers-reduced-motion, Save-Data / slow connection, or low-end hardware.
 */
export default function useStaticMode() {
  const prefersReducedMotion = useReducedMotion();
  const { saveData, slowConnection } = useDeviceProfile();
  const lowPower = Boolean(
    saveData ||
      slowConnection ||
      (typeof navigator !== 'undefined' &&
        Number(navigator.hardwareConcurrency) > 0 &&
        Number(navigator.hardwareConcurrency) <= 2) ||
      (typeof navigator !== 'undefined' &&
        Number(navigator.deviceMemory) > 0 &&
        Number(navigator.deviceMemory) <= 2)
  );
  return Boolean(prefersReducedMotion || lowPower);
}
