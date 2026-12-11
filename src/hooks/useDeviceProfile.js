import { useEffect, useState } from 'react';

const DEBOUNCE_MS = 150;

function getDeviceProfile() {
  const viewport = window.visualViewport;
  const width = Math.round(viewport?.width || window.innerWidth);
  const height = Math.round(viewport?.height || window.innerHeight);
  const deviceWidth = window.innerWidth;
  const aspect = height > 0 ? width / height : 1;
  const connection = navigator.connection;

  return {
    isMobile: deviceWidth < 768,
    isTablet: deviceWidth >= 768 && deviceWidth < 1200,
    isDesktop: deviceWidth >= 1200,
    isPortrait: height >= width,
    isLandscape: width > height,
    aspect,
    isTouch: window.matchMedia('(pointer: coarse)').matches,
    saveData: Boolean(connection?.saveData),
    slowConnection: ['slow-2g', '2g'].includes(connection?.effectiveType),
  };
}

function profilesMatch(left, right) {
  return Object.keys(left).every((key) => left[key] === right[key]);
}

export default function useDeviceProfile() {
  const [profile, setProfile] = useState(getDeviceProfile);

  useEffect(() => {
    let timeoutId;
    const pointerQuery = window.matchMedia('(pointer: coarse)');
    const updateProfile = () => {
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        const nextProfile = getDeviceProfile();
        setProfile((currentProfile) =>
          profilesMatch(currentProfile, nextProfile) ? currentProfile : nextProfile
        );
      }, DEBOUNCE_MS);
    };

    window.addEventListener('resize', updateProfile);
    window.addEventListener('orientationchange', updateProfile);
    window.visualViewport?.addEventListener('resize', updateProfile);
    if (pointerQuery.addEventListener) {
      pointerQuery.addEventListener('change', updateProfile);
    } else {
      pointerQuery.addListener(updateProfile);
    }
    navigator.connection?.addEventListener?.('change', updateProfile);

    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener('resize', updateProfile);
      window.removeEventListener('orientationchange', updateProfile);
      window.visualViewport?.removeEventListener('resize', updateProfile);
      if (pointerQuery.removeEventListener) {
        pointerQuery.removeEventListener('change', updateProfile);
      } else {
        pointerQuery.removeListener(updateProfile);
      }
      navigator.connection?.removeEventListener?.('change', updateProfile);
    };
  }, []);

  return profile;
}
