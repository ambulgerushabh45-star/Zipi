import { Link } from 'react-router-dom';
import LogoMark from '@/components/Logo';

export default function Logo({
  tone = 'dark',
  variant = 'mark',
  hideForIntro = false,
  loading = 'eager',
  sizes,
}) {
  return (
    <Link
      to="/"
      data-zipi-navbar-logo="true"
      className={`group inline-flex shrink-0 items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#00C8FF] ${
        hideForIntro ? 'pointer-events-none invisible opacity-0' : 'visible opacity-100'
      } transition-opacity duration-200`}
      aria-label="ZIPI INNOVATION Home"
    >
      <LogoMark
        variant={variant}
        size={variant === 'full' ? 'md' : 'h-9 w-9 md:h-10 md:w-10'}
        tone={tone}
        layoutId={variant === 'mark' ? 'zipi-navbar-mark' : undefined}
        loading={loading}
        sizes={sizes || (variant === 'mark' ? '40px' : '(max-width: 767px) 160px, 180px')}
        className="transition-transform duration-300 group-hover:scale-105"
      />
    </Link>
  );
}
