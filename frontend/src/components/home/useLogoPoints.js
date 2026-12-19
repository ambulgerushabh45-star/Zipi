import { useEffect, useState } from 'react';

const LOGO_SRC = '/images/zipi-logo-intro.jpg';
const SAMPLE_WIDTH = 300;
const STAR_AREA_RATIO = 0.6;

export function getSwarmPointCount(width) {
  if (width < 640) return 250;
  if (width < 1024) return 500;
  return 900;
}

function readLogoPixels(image) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return [];

  const scale = SAMPLE_WIDTH / image.naturalWidth;
  canvas.width = SAMPLE_WIDTH;
  canvas.height = Math.round(image.naturalHeight * scale);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const { data } = context.getImageData(
    0,
    0,
    canvas.width,
    Math.min(canvas.height, Math.round(canvas.height * STAR_AREA_RATIO))
  );
  const candidates = [];
  const sampledHeight = Math.min(canvas.height, Math.round(canvas.height * STAR_AREA_RATIO));

  for (let y = 0; y < sampledHeight; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const offset = (y * canvas.width + x) * 4;
      const red = data[offset];
      const green = data[offset + 1];
      const blue = data[offset + 2];
      const alpha = data[offset + 3];
      const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      const isCyan = green > 75 && blue > 90 && green > red * 1.12;
      const isWhite = red > 185 && green > 185 && blue > 185;

      if (alpha > 100 && luminance > 90 && (isCyan || isWhite)) {
        candidates.push({
          x: (x + 0.5) / canvas.width,
          y: (y + 0.5) / canvas.height,
          color: isWhite ? '#F5F8FC' : '#00C8E8',
        });
      }
    }
  }

  return candidates;
}

export function sampleLogoPoints(count, src = LOGO_SRC, signal) {
  return new Promise((resolve) => {
    const image = new Image();
    let settled = false;
    const finish = (points) => {
      if (settled) return;
      settled = true;
      image.onload = null;
      image.onerror = null;
      signal?.removeEventListener('abort', cancel);
      resolve(points);
    };
    const cancel = () => finish([]);

    image.onload = () => {
      try {
        const candidates = readLogoPixels(image);
        if (candidates.length === 0) {
          finish([]);
          return;
        }

        const points = Array.from({ length: count }, () => {
          const sample = candidates[Math.floor(Math.random() * candidates.length)];
          return { ...sample };
        });
        finish(points);
      } catch {
        finish([]);
      }
    };
    image.onerror = () => finish([]);
    signal?.addEventListener('abort', cancel, { once: true });
    image.src = src;
    if (signal?.aborted) {
      cancel();
    } else if (image.complete && image.naturalWidth > 0) {
      image.onload?.();
    }
  });
}

export default function useLogoPoints(count, enabled = true) {
  const [points, setPoints] = useState([]);

  useEffect(() => {
    let active = true;
    if (!enabled) {
      setPoints([]);
      return () => {
        active = false;
      };
    }

    const controller = new AbortController();
    sampleLogoPoints(count, LOGO_SRC, controller.signal).then((sampledPoints) => {
      if (active) setPoints(sampledPoints);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [count, enabled]);

  return points;
}
