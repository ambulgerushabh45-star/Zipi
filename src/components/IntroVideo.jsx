import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';

const VIDEO_SRC = '/videos/drone-intro.mp4?v=2';
const INTRO_TIMEOUT_MS = 15000;
const FAILURE_DELAY_MS = 1500;
const STALL_TIMEOUT_MS = 4000;
const AUDIO_FADE_IN_MS = 400;
const AUDIO_FADE_OUT_MS = 500;
const ACTIVATION_EVENTS = ['pointerdown', 'pointerup', 'click', 'touchend', 'keydown'];

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function logPlayback(label, video, playResult, currentTimeBefore = video.currentTime) {
  if (!import.meta.env.DEV) return;
  console.debug('[IntroVideo]', label, {
    muted: video.muted,
    currentTime: video.currentTime,
    currentTimeBefore,
    playResult,
  });
}

function isControlTarget(target) {
  return target instanceof Element
    && Boolean(target.closest('[data-intro-skip], [data-intro-sound-toggle]'));
}

export default function IntroVideo({ onComplete }) {
  const shouldReduceMotion = useReducedMotion();
  const videoRef = useRef(null);
  const closingRef = useRef(false);
  const completeRef = useRef(false);
  const soundBlockedRef = useRef(false);
  const wasPlayingRef = useRef(false);
  const hasAudioRef = useRef(true);
  const previousOverflowRef = useRef('');
  const safetyTimerRef = useRef(null);
  const failureTimerRef = useRef(null);
  const stallTimerRef = useRef(null);
  const audioFadeTimerRef = useRef(null);
  const volumeFadeFrameRef = useRef(null);
  const activationHandlerRef = useRef(null);
  const [isClosing, setIsClosing] = useState(false);
  const [hasAudio, setHasAudio] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [videoReady, setVideoReady] = useState(false);

  const removeActivationListeners = useCallback(() => {
    const handler = activationHandlerRef.current;
    if (!handler) return;
    ACTIVATION_EVENTS.forEach((name) => window.removeEventListener(name, handler, true));
    activationHandlerRef.current = null;
  }, []);

  const fadeVolumeIn = useCallback((video) => {
    if (volumeFadeFrameRef.current !== null) {
      window.cancelAnimationFrame(volumeFadeFrameRef.current);
    }

    video.volume = 0;
    const startedAt = performance.now();
    const step = () => {
      const progress = Math.min((performance.now() - startedAt) / AUDIO_FADE_IN_MS, 1);
      video.volume = 0.7 * progress;
      if (progress < 1) {
        volumeFadeFrameRef.current = window.requestAnimationFrame(step);
      } else {
        volumeFadeFrameRef.current = null;
      }
    };
    volumeFadeFrameRef.current = window.requestAnimationFrame(step);
  }, []);

  const finish = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    window.clearTimeout(safetyTimerRef.current);
    window.clearTimeout(failureTimerRef.current);
    window.clearTimeout(stallTimerRef.current);
    removeActivationListeners();

    if (volumeFadeFrameRef.current !== null) {
      window.cancelAnimationFrame(volumeFadeFrameRef.current);
      volumeFadeFrameRef.current = null;
    }

    const video = videoRef.current;
    if (video) {
      const startVolume = video.volume;
      const startedAt = performance.now();
      audioFadeTimerRef.current = window.setInterval(() => {
        const progress = Math.min((performance.now() - startedAt) / AUDIO_FADE_OUT_MS, 1);
        video.volume = startVolume * (1 - progress);
        if (progress === 1) {
          window.clearInterval(audioFadeTimerRef.current);
          audioFadeTimerRef.current = null;
          video.pause();
        }
      }, 25);
    }

    setIsClosing(true);
  }, [removeActivationListeners]);

  const scheduleFailure = useCallback(() => {
    if (closingRef.current || failureTimerRef.current !== null) return;
    failureTimerRef.current = window.setTimeout(finish, FAILURE_DELAY_MS);
  }, [finish]);

  const startStallTimer = useCallback(() => {
    if (closingRef.current || stallTimerRef.current !== null) return;
    stallTimerRef.current = window.setTimeout(() => {
      stallTimerRef.current = null;
      finish();
    }, STALL_TIMEOUT_MS);
  }, [finish]);

  const clearStallTimer = useCallback(() => {
    window.clearTimeout(stallTimerRef.current);
    stallTimerRef.current = null;
  }, []);

  const unlockAudio = useCallback(() => {
    const video = videoRef.current;
    if (!video || !hasAudioRef.current || !video.muted || video.paused || closingRef.current) {
      return false;
    }

    const currentTimeBefore = video.currentTime;
    try {
      video.volume = 0;
      video.muted = false;
      if (video.muted) throw new Error('The browser kept the video muted.');
      soundBlockedRef.current = false;
      fadeVolumeIn(video);
      removeActivationListeners();
      logPlayback(
        'first unmute',
        video,
        'play() not called; playback remains in sync',
        currentTimeBefore
      );
      return true;
    } catch {
      video.muted = true;
      video.volume = 0;
      logPlayback(
        'unmute blocked',
        video,
        'play() not called; waiting for another activation',
        currentTimeBefore
      );
      return false;
    }
  }, [fadeVolumeIn, removeActivationListeners]);

  const addActivationListeners = useCallback(() => {
    if (activationHandlerRef.current) return;
    const handler = (event) => {
      if (isControlTarget(event.target)) return;
      if (
        event.type === 'keydown'
        && ['Escape', ' ', 'Enter'].includes(event.key)
      ) return;
      unlockAudio();
    };
    activationHandlerRef.current = handler;
    ACTIVATION_EVENTS.forEach((name) => window.addEventListener(name, handler, true));
  }, [unlockAudio]);

  const detectAudio = useCallback((video) => {
    let detected;
    if ('audioTracks' in video) {
      detected = video.audioTracks.length > 0;
    } else if (typeof video.mozHasAudio === 'boolean') {
      detected = video.mozHasAudio;
    } else if (typeof video.webkitAudioDecodedByteCount === 'number') {
      if (video.webkitAudioDecodedByteCount > 0) detected = true;
      else if (video.currentTime > 1.5) detected = false;
    }

    if (typeof detected === 'boolean') {
      hasAudioRef.current = detected;
      setHasAudio(detected);
      if (!detected) removeActivationListeners();
    }
  }, [removeActivationListeners]);

  const toggleSound = useCallback(() => {
    const video = videoRef.current;
    if (!video || !hasAudioRef.current) return;
    if (video.muted) {
      unlockAudio();
    } else {
      video.muted = true;
    }
  }, [unlockAudio]);

  const handleExitComplete = useCallback(() => {
    if (completeRef.current) return;
    completeRef.current = true;
    onComplete?.();
  }, [onComplete]);

  useEffect(() => {
    previousOverflowRef.current = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflowRef.current;
    };
  }, []);

  useEffect(() => {
    if (shouldReduceMotion || prefersReducedMotion()) {
      finish();
      return undefined;
    }

    const video = videoRef.current;
    if (!video) return undefined;

    safetyTimerRef.current = window.setTimeout(finish, INTRO_TIMEOUT_MS);
    const startPlayback = async () => {
      video.muted = true;
      logPlayback('start', video, 'trying unmuted play()');
      try {
        video.muted = false;
        video.volume = 0.7;
        await video.play();
        if (closingRef.current) return;
        soundBlockedRef.current = false;
        removeActivationListeners();
        logPlayback('start', video, 'unmuted play() resolved');
      } catch {
        if (closingRef.current) return;
        logPlayback('start', video, 'unmuted play() rejected');
        video.muted = true;
        video.volume = 0;
        try {
          await video.play();
          if (closingRef.current) return;
          soundBlockedRef.current = true;
          addActivationListeners();
          logPlayback('muted fallback', video, 'muted play() resolved');
        } catch {
          scheduleFailure();
        }
      }
    };

    void startPlayback();
    return () => {
      window.clearTimeout(safetyTimerRef.current);
      window.clearTimeout(failureTimerRef.current);
      window.clearTimeout(stallTimerRef.current);
      window.clearInterval(audioFadeTimerRef.current);
      if (volumeFadeFrameRef.current !== null) {
        window.cancelAnimationFrame(volumeFadeFrameRef.current);
      }
      removeActivationListeners();
      video.pause();
    };
  }, [
    addActivationListeners,
    finish,
    removeActivationListeners,
    scheduleFailure,
    shouldReduceMotion,
  ]);

  useEffect(() => {
    const handleVisibilityChange = async () => {
      const video = videoRef.current;
      if (!video || closingRef.current) return;

      if (document.hidden) {
        wasPlayingRef.current = !video.paused && !video.ended;
        video.pause();
      } else if (wasPlayingRef.current) {
        wasPlayingRef.current = false;
        try {
          await video.play();
          clearStallTimer();
        } catch {
          if (closingRef.current) return;
          video.muted = true;
          video.volume = 0;
          try {
            await video.play();
            clearStallTimer();
            if (closingRef.current) return;
            soundBlockedRef.current = true;
            addActivationListeners();
          } catch {
            scheduleFailure();
          }
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [addActivationListeners, clearStallTimer, scheduleFailure]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' || event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        finish();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [finish]);

  return (
    <AnimatePresence onExitComplete={handleExitComplete}>
      {!isClosing && (
        <motion.div
          key="zipi-intro-video"
          className="pointer-events-none fixed inset-0 z-[2147483647] h-[100dvh] min-h-[100svh] overflow-hidden bg-[#02040a] text-white"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.6, ease: 'easeOut' }}
          role="dialog"
          aria-modal="true"
          aria-label="ZIPI video introduction"
        >
          <div aria-live="polite" className="sr-only">Loading ZIPI</div>
          <motion.video
            ref={videoRef}
            muted
            autoPlay
            playsInline
            preload="auto"
            src={VIDEO_SRC}
            controls={false}
            onEnded={finish}
            onError={(event) => {
              if (event.currentTarget.error?.code === 4) {
                console.warn('[IntroVideo] Unsupported video codec; encode the intro with H.264 video and AAC audio.');
              }
              scheduleFailure();
            }}
            onCanPlayThrough={() => {
              setVideoReady(true);
              clearStallTimer();
            }}
            onPlaying={() => {
              setVideoReady(true);
              clearStallTimer();
            }}
            onWaiting={startStallTimer}
            onStalled={startStallTimer}
            onVolumeChange={(event) => setIsMuted(event.currentTarget.muted)}
            onLoadedMetadata={(event) => detectAudio(event.currentTarget)}
            onCanPlay={(event) => detectAudio(event.currentTarget)}
            onTimeUpdate={(event) => detectAudio(event.currentTarget)}
            aria-label="ZIPI introductory video"
            initial={{ opacity: 0 }}
            animate={{ opacity: videoReady ? 1 : 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            style={{ transform: 'translateZ(0)' }}
            className="pointer-events-none absolute inset-0 h-full w-full bg-[#02040a] object-cover object-center"
          />

          <div className="pointer-events-none absolute right-[max(1rem,env(safe-area-inset-right))] top-[max(1rem,env(safe-area-inset-top))] z-10 flex items-center gap-2">
            {hasAudio && (
              <button
                type="button"
                data-intro-sound-toggle
                onClick={toggleSound}
                className="pointer-events-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white/85 backdrop-blur-md transition hover:border-cyan-300/70 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                aria-label={isMuted ? 'Turn sound on' : 'Turn sound off'}
              >
                {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
            )}
            <button
              type="button"
              data-intro-skip
              onClick={finish}
              className="pointer-events-auto min-h-11 min-w-16 rounded-full border border-white/20 bg-black/45 px-4 font-mono text-[10px] uppercase tracking-[0.18em] text-white/85 backdrop-blur-md transition hover:border-cyan-300/70 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              aria-label="Skip introduction"
            >
              Skip
            </button>
          </div>

          <AnimatePresence>
            {hasAudio && isMuted && (
              <motion.button
                key="intro-sound-pill"
                type="button"
                onClick={unlockAudio}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-auto absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-10 inline-flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-full border border-cyan-300/35 bg-[#02040a]/75 px-5 font-mono text-[10px] font-semibold tracking-[0.18em] text-cyan-100 shadow-[0_0_22px_rgba(0,200,232,0.12)] backdrop-blur-md animate-pulse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                aria-label="Tap for sound"
              >
                <Volume2 className="h-4 w-4" />
                TAP FOR SOUND
              </motion.button>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
