import { motion, useReducedMotion } from 'framer-motion';

export default function Logo({
  variant = 'full',
  size = 'md',
  animated = false,
  className = '',
  layoutId,
  loading = 'eager',
  sizes,
}) {
  const reduceMotion = useReducedMotion();
  const sizeClasses = {
    sm: variant === 'mark' ? 'h-8 w-8' : 'h-10',
    md: variant === 'mark' ? 'h-10 w-10' : 'h-14',
    lg: variant === 'mark' ? 'h-16 w-16' : 'h-24',
  };
  const logoSize = sizeClasses[size] || size;
  const source = variant === 'mark' ? '/zipi-mark-transparent.webp' : '/zipi-logo-full.webp';
  const imageSizing = variant === 'full' && sizeClasses[size] ? 'w-auto object-contain' : 'object-contain';
  const explicitSizes =
    sizes ||
    (variant === 'mark' ? '40px' : '(max-width: 639px) 160px, 180px');

  return (
    <motion.img
      layoutId={layoutId}
      src={source}
      alt="ZIPI INNOVATION"
      draggable="false"
      loading={loading}
      decoding="async"
      sizes={explicitSizes}
      width={variant === 'mark' ? 256 : 640}
      height={variant === 'mark' ? 256 : 199}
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
