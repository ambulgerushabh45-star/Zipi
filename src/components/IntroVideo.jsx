import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Play, Volume2, VolumeX } from 'lucide-react';
import useDeviceProfile from '@/hooks/useDeviceProfile';

const MAIN_VIDEO_SRC = '/videos/drone-intro.mp4?v=2';
const MOBILE_VIDEO_SRC = '/videos/drone-intro-mobile.mp4?v=2';
const INTRO_TIMEOUT_MS = 15000;
const FAILURE_DELAY_MS = 2000;
const AUDIO_FADE_IN_MS = 400;
const AUDIO_FADE_OUT_MS = 500;
const RETRY_LIMIT = 3;
const ACTIVATION_EVENTS = ['touchend', 'click', 'keydown'];

let mobileVideoCheck;

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function isThreeGConnection() {
  return navigator.connection?.effectiveType === '3g';
}

function canUseMobileVideo() {
  if (!mobileVideoCheck) {
    mobileVideoCheck = fetch(MOBILE_VIDEO_SRC, { method: 'HEAD', cache: 'force-cache' })
      .then((response) => {
        const contentType = response.headers.get('content-type') || '';
        return response.ok && !/^text\/html\b/i.test(contentType);
      })
      .catch(() => false);
  }
  return mobileVideoCheck;
}

function isControlTarget(target) {
  return target instanceof Element
    && Boolean(target.closest('[data-intro-skip], [data-intro-sound-toggle], [data-intro-play]'));
}

function logPlayback(label, video, result, profile, src, fitMode) {
  if (!import.meta.env.DEV) return;
  console.debug('[IntroVideo]', label, {
    profile,
    src,
    fitMode,
    muted: video?.muted,
    paused: video?.paused,
    readyState: video?.readyState,
    result,
  });
}

export default function IntroVideo({ onComplete }) {
  const profile = useDeviceProfile();
  const shouldReduceMotion = useReducedMotion();
  const videoRef = useRef(null);
  const backgroundVideoRef = useRef(null);
  const closingRef = useRef(false);
  const completeRef = useRef(false);
  const wasPlayingRef = useRef(false);
  const hasAudioRef = useRef(true);
  const playbackAttemptsRef = useRef(0);
  const playAttemptInFlightRef = useRef(false);
  const previousOverflowRef = useRef('');
  const safetyTimerRef = useRef(null);
  const failureTimerRef = useRef(null);
  const pausedTimerRef = useRef(null);
  const audioFadeTimerRef = useRef(null);
  const volumeFadeFrameRef = useRef(null);
  const activationHandlerRef = useRef(null);
  const sourceSelectedRef = useRef(false);
  const startsMutedRef = useRef(true);
  const latestStateRef = useRef(null);
  const [src, setSrc] = useState('');
  const [isClosing, setIsClosing] = useState(false);
  const [hasAudio, setHasAudio] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [videoReady, setVideoReady] = useState(false);
  const [videoAspect, setVideoAspect] = useState(0);
  const [showPlayButton, setShowPlayButton] = useState(false);

  const fitMode = useMemo(() => {
    if (!videoAspect) return 'cover';
    if (profile.isDesktop || (profile.isTablet && profile.isLandscape)) return 'cover';
    const aspectDifference = Math.abs(profile.aspect - videoAspect) / videoAspect;
    return aspectDifference < 0.15 ? 'cover' : 'contain';
  }, [profile.aspect, profile.isDesktop, profile.isLandscape, profile.isTablet, videoAspect]);
  latestStateRef.current = { profile, src, fitMode };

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
    window.clearTimeout(pausedTimerRef.current);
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
          backgroundVideoRef.current?.pause();
        }
      }, 25);
    }

    setIsClosing(true);
  }, [removeActivationListeners]);

  const scheduleFailure = useCallback(() => {
    if (closingRef.current || failureTimerRef.current !== null) return;
    failureTimerRef.current = window.setTimeout(finish, FAILURE_DELAY_MS);
  }, [finish]);

  const fadeAndUnlockAudio = useCallback((video) => {
    if (!video || !hasAudioRef.current || !video.muted || closingRef.current) return false;
    try {
      video.volume = 0;
      video.muted = false;
      if (video.muted) throw new Error('Unmuting was rejected.');
      fadeVolumeIn(video);
      removeActivationListeners();
      setShowPlayButton(false);
      const current = latestStateRef.current;
      logPlayback('first unmute', video, 'playback kept in sync', current.profile, current.src, current.fitMode);
      return true;
    } catch {
      video.muted = true;
      video.volume = 0;
      return false;
    }
  }, [fadeVolumeIn, removeActivationListeners]);

  const addActivationListeners = useCallback(() => {
    if (activationHandlerRef.current) return;
    const handler = (event) => {
      if (isControlTarget(event.target)) return;
      if (event.type === 'keydown' && ['Escape', ' ', 'Enter'].includes(event.key)) return;

      const video = videoRef.current;
      if (video?.paused && !video.ended) {
        video.muted = true;
        const result = video.play();
        playbackAttemptsRef.current += 1;
        result.then(() => {
          if (closingRef.current) return;
          setShowPlayButton(false);
          setVideoReady(true);
          fadeAndUnlockAudio(video);
          clearTimeout(failureTimerRef.current);
          failureTimerRef.current = null;
          const current = latestStateRef.current;
          logPlayback('activation resume', video, 'play() resolved', current.profile, current.src, current.fitMode);
        }).catch((error) => {
          const current = latestStateRef.current;
          logPlayback('activation resume', video, `play() rejected: ${error?.name || 'Error'}`, current.profile, current.src, current.fitMode);
          scheduleFailure();
        });
        return;
      }
      fadeAndUnlockAudio(video);
    };
    activationHandlerRef.current = handler;
    ACTIVATION_EVENTS.forEach((name) => window.addEventListener(name, handler, true));
  }, [fadeAndUnlockAudio, scheduleFailure]);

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

  const attemptPlay = useCallback(async (reason, allowSound = false) => {
    const video = videoRef.current;
    if (!video || closingRef.current || document.hidden || video.ended) return;
    if (!video.paused) {
      if (allowSound && hasAudioRef.current && video.muted) {
        video.muted = false;
        video.volume = 0.7;
        try {
          await video.play();
          const current = latestStateRef.current;
          logPlayback(reason, video, 'play() resolved while already playing; no restart', current.profile, current.src, current.fitMode);
          if (video.muted) {
            addActivationListeners();
          } else {
            removeActivationListeners();
          }
        } catch (error) {
          video.muted = true;
          video.volume = 0;
          addActivationListeners();
          const current = latestStateRef.current;
          logPlayback(reason, video, `play() rejected while already playing: ${error?.name || 'Error'}`, current.profile, current.src, current.fitMode);
        }
      }
      return;
    }
    if (playAttemptInFlightRef.current) return;
    if (playbackAttemptsRef.current >= RETRY_LIMIT) {
      scheduleFailure();
      return;
    }

    playbackAttemptsRef.current += 1;
    const attemptNumber = playbackAttemptsRef.current;
    if (allowSound && attemptNumber === 1) {
      video.muted = false;
      video.volume = 0.7;
    } else {
      video.defaultMuted = true;
      video.muted = true;
      video.volume = 0;
    }

    playAttemptInFlightRef.current = true;
    try {
      await video.play();
      playAttemptInFlightRef.current = false;
      if (closingRef.current) return;
      clearTimeout(failureTimerRef.current);
      failureTimerRef.current = null;
      setShowPlayButton(false);
      const current = latestStateRef.current;
      logPlayback(reason, video, 'play() resolved', current.profile, current.src, current.fitMode);
      if (video.muted) {
        addActivationListeners();
      } else {
        removeActivationListeners();
      }
    } catch (error) {
      playAttemptInFlightRef.current = false;
      const current = latestStateRef.current;
      logPlayback(reason, video, `play() rejected: ${error?.name || 'Error'}`, current.profile, current.src, current.fitMode);
      if (allowSound && attemptNumber < RETRY_LIMIT) {
        video.muted = true;
        video.volume = 0;
        await attemptPlay('muted fallback');
      } else if (attemptNumber >= RETRY_LIMIT) {
        scheduleFailure();
      } else {
        addActivationListeners();
        scheduleFailure();
      }
    }
  }, [addActivationListeners, removeActivationListeners, scheduleFailure]);

  const handleExitComplete = useCallback(() => {
    if (completeRef.current) return;
    completeRef.current = true;
    onComplete?.();
  }, [onComplete]);

  const handlePlayClick = useCallback(() => {
    const video = videoRef.current;
    if (!video || closingRef.current) return;
    clearTimeout(failureTimerRef.current);
    failureTimerRef.current = null;
    void attemptPlay('play button', !profile.isTouch && hasAudioRef.current);
  }, [attemptPlay, profile.isTouch]);

  const toggleSound = useCallback(() => {
    const video = videoRef.current;
    if (!video || !hasAudioRef.current) return;
    if (video.muted) {
      if (video.paused) {
        void attemptPlay('sound button', true);
      } else {
        fadeAndUnlockAudio(video);
      }
    } else {
      video.muted = true;
    }
  }, [attemptPlay, fadeAndUnlockAudio]);

  useEffect(() => {
    previousOverflowRef.current = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflowRef.current;
    };
  }, []);

  useEffect(() => {
    safetyTimerRef.current = window.setTimeout(finish, INTRO_TIMEOUT_MS);
    return () => window.clearTimeout(safetyTimerRef.current);
  }, [finish]);

  useEffect(() => {
    if (shouldReduceMotion || prefersReducedMotion() || profile.saveData || profile.slowConnection) {
      finish();
      return undefined;
    }
    if (sourceSelectedRef.current) return undefined;

    let cancelled = false;
    const chooseSource = async () => {
      const shouldCheckMobile = (profile.isMobile && profile.isPortrait) || isThreeGConnection();
      const useMobile = shouldCheckMobile && await canUseMobileVideo();
      if (cancelled) return;

      const selectedSrc = useMobile ? MOBILE_VIDEO_SRC : MAIN_VIDEO_SRC;
      if (sourceSelectedRef.current) return;
      sourceSelectedRef.current = true;
      startsMutedRef.current = profile.isTouch;
      const preloadLink = document.getElementById('intro-video-preload');
      const metadataOnly = isThreeGConnection();
      if (preloadLink) {
        preloadLink.setAttribute('href', selectedSrc);
        if (metadataOnly) {
          preloadLink.media = 'not all';
        } else {
          preloadLink.media = 'all';
        }
      }
      setSrc(selectedSrc);
      if (import.meta.env.DEV) {
        console.debug('[IntroVideo] selected source', { profile, src: selectedSrc });
      }
    };

    void chooseSource();
    return () => {
      cancelled = true;
    };
  }, [finish, profile, shouldReduceMotion]);

  useLayoutEffect(() => {
    if (!src) return undefined;

    const video = videoRef.current;
    const backgroundVideo = backgroundVideoRef.current;
    if (!video) return undefined;
    const metadataOnly = isThreeGConnection();
    video.defaultMuted = true;
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('webkit-playsinline', '');
    video.preload = metadataOnly ? 'metadata' : 'auto';

    pausedTimerRef.current = window.setTimeout(() => {
      if (video.paused && !video.ended && !closingRef.current) {
        setShowPlayButton(true);
        scheduleFailure();
      }
    }, 800);

    const initialPlay = async () => {
      if (startsMutedRef.current) {
        addActivationListeners();
        await attemptPlay('initial muted play');
      } else {
        await attemptPlay('initial sound play', hasAudioRef.current);
      }
    };

    void initialPlay();
    return () => {
      window.clearTimeout(safetyTimerRef.current);
      window.clearTimeout(failureTimerRef.current);
      window.clearTimeout(pausedTimerRef.current);
      window.clearInterval(audioFadeTimerRef.current);
      if (volumeFadeFrameRef.current !== null) {
        window.cancelAnimationFrame(volumeFadeFrameRef.current);
      }
      removeActivationListeners();
      video.pause();
      backgroundVideo?.pause();
    };
  }, [addActivationListeners, attemptPlay, finish, removeActivationListeners, scheduleFailure, src]);

  useEffect(() => {
    const video = videoRef.current;
    const backgroundVideo = backgroundVideoRef.current;
    if (!video || !backgroundVideo || fitMode !== 'contain') return undefined;

    const syncBackground = () => {
      if (Math.abs(backgroundVideo.currentTime - video.currentTime) > 0.15) {
        try {
          backgroundVideo.currentTime = video.currentTime;
        } catch {
          // Metadata may not have loaded yet; the next timeupdate will sync it.
        }
      }
      if (video.paused) {
        backgroundVideo.pause();
      } else if (backgroundVideo.paused) {
        void backgroundVideo.play()
          .then(() => {
            const current = latestStateRef.current;
            logPlayback('backdrop sync', backgroundVideo, 'play() resolved', current.profile, current.src, current.fitMode);
          })
          .catch((error) => {
            const current = latestStateRef.current;
            logPlayback('backdrop sync', backgroundVideo, `play() rejected: ${error?.name || 'Error'}`, current.profile, current.src, current.fitMode);
          });
      }
    };

    video.addEventListener('timeupdate', syncBackground);
    video.addEventListener('play', syncBackground);
    video.addEventListener('pause', syncBackground);
    syncBackground();
    return () => {
      video.removeEventListener('timeupdate', syncBackground);
      video.removeEventListener('play', syncBackground);
      video.removeEventListener('pause', syncBackground);
    };
  }, [fitMode, src, videoReady]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    console.debug('[IntroVideo] device profile', profile);
  }, [profile]);

  useEffect(() => {
    const handleVisibilityChange = async () => {
      const video = videoRef.current;
      const backgroundVideo = backgroundVideoRef.current;
      if (!video || closingRef.current) return;

      if (document.hidden) {
        wasPlayingRef.current = !video.paused && !video.ended;
        video.pause();
        backgroundVideo?.pause();
      } else if (wasPlayingRef.current && !video.ended) {
        wasPlayingRef.current = false;
        try {
          await video.play();
          const current = latestStateRef.current;
          logPlayback('visibility resume', video, 'play() resolved', current.profile, current.src, current.fitMode);
        } catch (error) {
          const current = latestStateRef.current;
          logPlayback('visibility resume', video, `play() rejected: ${error?.name || 'Error'}`, current.profile, current.src, current.fitMode);
          video.muted = true;
          video.volume = 0;
          try {
            await video.play();
            addActivationListeners();
            const latest = latestStateRef.current;
            logPlayback('visibility muted fallback', video, 'play() resolved', latest.profile, latest.src, latest.fitMode);
          } catch (fallbackError) {
            const latest = latestStateRef.current;
            logPlayback('visibility muted fallback', video, `play() rejected: ${fallbackError?.name || 'Error'}`, latest.profile, latest.src, latest.fitMode);
            scheduleFailure();
          }
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [addActivationListeners, scheduleFailure]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' || event.key === ' ' || event.key === 'Enter') {
        if (event.target instanceof Element && event.target.closest('[data-intro-play]')) {
          return;
        }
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
          className="intro-video-overlay pointer-events-none z-[2147483647] text-white"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0.6 : 0.6, ease: 'easeOut' }}
          role="dialog"
          aria-modal="true"
          aria-label="ZIPI video introduction"
        >
          <div aria-live="polite" className="sr-only">Loading ZIPI</div>
          {src && fitMode === 'contain' && (
            <video
              ref={backgroundVideoRef}
              src={src}
              muted
              playsInline
              crossOrigin="anonymous"
              preload={isThreeGConnection() ? 'metadata' : 'auto'}
              aria-hidden="true"
              tabIndex={-1}
              className="pointer-events-none absolute inset-0 h-full w-full scale-[1.2] object-cover object-center brightness-50 blur-[24px]"
            />
          )}
          {src && (
            <motion.video
              ref={videoRef}
              muted
              autoPlay
              playsInline
              crossOrigin="anonymous"
              preload={isThreeGConnection() ? 'metadata' : 'auto'}
              src={src}
              controls={false}
              onEnded={finish}
              onError={(event) => {
                if (event.currentTarget.error?.code === 4) {
                  console.warn('[IntroVideo] Unsupported video codec; use H.264 video, AAC audio, and yuv420p pixel format.');
                }
                scheduleFailure();
              }}
              onLoadedMetadata={(event) => {
                const currentVideo = event.currentTarget;
                if (currentVideo.videoWidth && currentVideo.videoHeight) {
                  setVideoAspect(currentVideo.videoWidth / currentVideo.videoHeight);
                }
                detectAudio(currentVideo);
              }}
              onLoadedData={(event) => {
                detectAudio(event.currentTarget);
                if (event.currentTarget.paused) void attemptPlay('loadeddata retry');
              }}
              onCanPlay={(event) => {
                detectAudio(event.currentTarget);
                if (event.currentTarget.paused) void attemptPlay('canplay retry');
              }}
              onCanPlayThrough={() => setVideoReady(true)}
              onPlaying={(event) => {
                setVideoReady(true);
                setShowPlayButton(false);
                clearTimeout(failureTimerRef.current);
                failureTimerRef.current = null;
                logPlayback('playing', event.currentTarget, 'playing event', profile, src, fitMode);
              }}
              onSuspend={(event) => {
                if (event.currentTarget.paused) void attemptPlay('suspend retry');
              }}
              onVolumeChange={(event) => setIsMuted(event.currentTarget.muted)}
              onTimeUpdate={(event) => detectAudio(event.currentTarget)}
              aria-label="ZIPI introductory video"
              initial={{ opacity: 0 }}
              animate={{ opacity: videoReady ? 1 : 0 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              style={{ transform: 'translateZ(0)', objectFit: fitMode, objectPosition: 'center' }}
              className="pointer-events-none absolute inset-0 h-full w-full bg-[#02040a]"
            />
          )}

          <div className="intro-video-controls pointer-events-none absolute z-10 flex items-center">
            {hasAudio && (
              <button
                type="button"
                data-intro-sound-toggle
                onClick={toggleSound}
                className="intro-video-control pointer-events-auto inline-flex items-center justify-center rounded-full border border-white/20 bg-black/45 text-white/85 backdrop-blur-md transition hover:border-cyan-300/70 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                aria-label={isMuted ? 'Turn sound on' : 'Turn sound off'}
              >
                {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
            )}
            <button
              type="button"
              data-intro-skip
              onClick={finish}
              className="intro-video-control pointer-events-auto min-w-16 rounded-full border border-white/20 bg-black/45 px-4 font-mono uppercase tracking-[0.18em] text-white/85 backdrop-blur-md transition hover:border-cyan-300/70 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              aria-label="Skip introduction"
            >
              Skip
            </button>
          </div>

          {showPlayButton && (
            <button
              type="button"
              data-intro-play
              onClick={handlePlayClick}
              className="intro-video-play pointer-events-auto absolute left-1/2 top-1/2 z-10 inline-flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-cyan-300/50 bg-black/65 text-white shadow-[0_0_26px_rgba(34,211,238,0.3)] backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              aria-label="Play introduction video"
            >
              <Play className="h-6 w-6 fill-current" />
            </button>
          )}

          <AnimatePresence>
            {hasAudio && isMuted && (
              <motion.button
                key="intro-sound-pill"
                type="button"
                onClick={() => {
                  const video = videoRef.current;
                  if (video?.paused) {
                    void attemptPlay('sound pill', true);
                  } else {
                    fadeAndUnlockAudio(video);
                  }
                }}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.2 }}
                className="intro-video-sound-pill pointer-events-auto absolute left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-cyan-300/35 bg-[#02040a]/75 font-mono font-semibold tracking-[0.14em] text-cyan-100 shadow-[0_0_22px_rgba(0,200,232,0.12)] backdrop-blur-md animate-pulse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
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
