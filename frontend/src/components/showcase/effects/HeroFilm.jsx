import React, { useRef, useEffect, useState } from 'react';

export default function HeroFilm({ film, isVisible, className = '' }) {
  const videoRef = useRef(null);
  const [hasError, setHasError] = useState(false);
  const [showPoster, setShowPoster] = useState(true);
  const [showSoundPill, setShowSoundPill] = useState(true);

  const prefersReducedMotion = typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prefersReducedData = typeof window !== 'undefined' &&
    (navigator.connection?.saveData === true);

  const hasFilm = Boolean(film?.video);

  useEffect(() => {
    if (!hasFilm) return;
    const video = videoRef.current;
    if (!video) return;

    const handleCanPlay = () => {
      setShowPoster(false);
    };

    const handleError = () => {
      setHasError(true);
      setShowPoster(true);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        video.pause();
      } else if (isVisible && !showSoundPill) {
        video.play().catch(() => {});
      }
    };

    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('error', handleError);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    if (isVisible && !prefersReducedMotion && !prefersReducedData) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }

    return () => {
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('error', handleError);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isVisible, prefersReducedMotion, prefersReducedData, showSoundPill, hasFilm]);

  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.muted) {
      video.muted = false;
      setShowSoundPill(false);
    } else {
      video.muted = true;
      setShowSoundPill(true);
    }
  };

  if (!hasFilm) return null;

  if (hasError || prefersReducedMotion || prefersReducedData) {
    return (
      film.poster && (
        <div className={`relative w-full h-full ${className}`}>
          <img
            src={film.poster}
            alt=""
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
        </div>
      )
    );
  }

  return (
    <div className={`relative w-full h-full ${className}`}>
      <video
        ref={videoRef}
        src={film.video}
        poster={film.poster}
        preload="metadata"
        autoPlay
        muted
        loop
        playsInline
        className="w-full h-full object-cover"
        aria-hidden="true"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />

      {showPoster && film.poster && (
        <img
          src={film.poster}
          alt=""
          className="w-full h-full object-cover opacity-100 transition-opacity duration-300"
        />
      )}

      {showSoundPill && !showPoster && (
        <button
          onClick={toggleSound}
          className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-full bg-black/60 backdrop-blur border border-white/20 text-white/90 text-xs font-mono uppercase tracking-wider hover:bg-black/80 transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-400"
          aria-label="Enable audio"
        >
          TAP FOR SOUND
        </button>
      )}
    </div>
  );
}