import { motion, useReducedMotion } from 'framer-motion';

export default function Logo({
  variant = 'full',
  size = 'md',
  animated = false,
  className = '',
  layoutId,
}) {
  const reduceMotion = useReducedMotion();
  const sizes = {
    sm: variant === 'mark' ? 'h-8 w-8' : 'h-10',
    md: variant === 'mark' ? 'h-10 w-10' : 'h-14',
    lg: variant === 'mark' ? 'h-16 w-16' : 'h-24',
  };
  const logoSize = sizes[size] || size;
  const source = variant === 'mark' ? '/zipi-mark-transparent.png' : '/zipi-logo-full.png';
  const imageSizing = variant === 'full' && sizes[size] ? 'w-auto object-contain' : 'object-contain';

  return (
    <motion.img
      layoutId={layoutId}
      src={source}
      alt="ZIPI INNOVATION"
      draggable="false"
      width={variant === 'mark' ? 1254 : 1800}
      height={variant === 'mark' ? 1254 : 560}
      className={`${logoSize} ${imageSizing} ${className}`}
      initial={animated && !reduceMotion ? { opacity: 0, scale: 0.82 } : false}
      animate={
        animated && !reduceMotion
          ? { opacity: 1, scale: [0.82, 1.05, 1] }
          : { opacity: 1, scale: 1 }
      }
      transition={{ duration: animated && !reduceMotion ? 0.9 : 0, ease: [0.22, 1, 0.36, 1] }}
    />
  );
}
