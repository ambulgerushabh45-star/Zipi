/**
 * Runtime background removal for white-backdrop studio photos.
 *
 * The controller pack (public/images/products/zipi-controller/) ships fully
 * opaque PNGs on a white studio backdrop. Rather than framing those photos in
 * a light card, this module strips the backdrop in the browser so the product
 * can sit directly on the dark cyan stage — the same transparent look the
 * ZIPI Nano Drone photos already have. No image or manifest file is touched:
 * the original stays on disk and is still what the page requests first.
 *
 * Pipeline (plain detached <canvas>, no dependencies):
 *   1. load the image and draw it onto an off-DOM canvas scaled to at most
 *      1400 px wide (aspect ratio kept);
 *   2. flood-fill from all four edges — corners included — through pixels
 *      that are near-white or very light grey (18/255 tolerance per channel)
 *      and clear their alpha. The fill only travels through pixels it can
 *      reach from the edges, so white details *inside* the product (accent
 *      strips, buttons) keep their alpha and stay visible;
 *   3. smooth the edge: erode the subject by 1 px, then feather the alpha
 *      over ~1.5 px so no white halo survives;
 *   4. quality check — reject the cutout when the removed area is under 15 %
 *      or over 90 % of the frame, or when the kept subject bleeds off more
 *      than 2 canvas edges (the flood failed to isolate a centred product).
 *      A rejected cutout leaves the caller on its framed studio card;
 *   5. encode with canvas.toBlob('image/webp') and hand out a blob URL.
 *
 * Results are cached by src so each photo is processed at most once, work is
 * scheduled with requestIdleCallback (setTimeout fallback) so it never
 * competes with the main thread, and blob URLs are reference counted: the
 * last consumer to unmount revokes them.
 */

/** Backdrops wider than this are downscaled before processing. */
const MAX_WIDTH = 1400;
/** Per-channel tolerance for "near-white / very light grey" (out of 255). */
const TOLERANCE = 18;
/** Removed area outside this window means the fill did not isolate a subject. */
const MIN_REMOVED = 0.15;
const MAX_REMOVED = 0.97;
/** The kept subject may bleed off at most this many canvas edges. */
const MAX_SUBJECT_EDGES = 2;
/** Separable [1 4 6 4 1]/16 kernel ≈ 1.5 px feather. */
const FEATHER_WEIGHTS = [1, 4, 6, 4, 1];
/** Idle deadline so a queued cutout always runs, even during long frames. */
const IDLE_TIMEOUT = 2000;

/**
 * src -> { blob, failed, promise, url, refs }. Entries keep their (small)
 * encoded Blob for the life of the session so a photo is only ever decoded
 * and processed once; only the object URLs are created and revoked on demand.
 */
const cache = new Map();

const isDev = import.meta.env.DEV;

function log(...args) {
  if (isDev) console.info('[cutout]', ...args);
}

/** Short, readable name for the dev log: "zipi-controller/02_Angles…/03_left…". */
function shortName(src) {
  return String(src).split('/').slice(-2).join('/');
}

/** Run `task` when the browser is idle; falls back to a 1 ms timeout. */
function runWhenIdle(task) {
  const globals = typeof globalThis !== 'undefined' ? globalThis : {};
  if (typeof globals.requestIdleCallback === 'function') {
    globals.requestIdleCallback(task, { timeout: IDLE_TIMEOUT });
    return;
  }
  globals.setTimeout(task, 1);
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('image failed to load'));
    image.src = src;
  });
}

function isNearWhite(data, index) {
  const p = index * 4;
  const limit = 255 - TOLERANCE;
  return data[p] >= limit && data[p + 1] >= limit && data[p + 2] >= limit;
}

/**
 * Flood-fill the backdrop: seed every pixel of the four edges (corners are
 * edge pixels, seeded explicitly for clarity) and walk outwards only through
 * near-white pixels. Pixels behind the product are unreachable and survive.
 * Returns { removed: Uint8Array, count, ratio }.
 */
function floodBackdrop(data, width, height) {
  const total = width * height;
  const removed = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const push = (index) => {
    if (!removed[index] && isNearWhite(data, index)) {
      removed[index] = 1;
      queue[tail++] = index;
    }
  };

  // All four edges; the corner pixels are part of both loops they belong to.
  for (let x = 0; x < width; x += 1) {
    push(x); // top edge (incl. top-left / top-right corners)
    push((height - 1) * width + x); // bottom edge (incl. both bottom corners)
  }
  for (let y = 0; y < height; y += 1) {
    push(y * width); // left edge
    push(y * width + width - 1); // right edge
  }

  while (head < tail) {
    const index = queue[head++];
    const x = index % width;
    const y = (index - x) / width;
    if (x > 0) push(index - 1);
    if (x < width - 1) push(index + 1);
    if (y > 0) push(index - width);
    if (y < height - 1) push(index + width);
  }

  let count = 0;
  for (let i = 0; i < total; i += 1) if (removed[i]) count += 1;
  return { removed, count, ratio: count / total };
}

/** How many canvas edges the kept (opaque) subject still touches. */
function countSubjectEdges(data, removed, width, height) {
  const kept = (index) => !removed[index] && data[index * 4 + 3] > 0;
  const edges = [false, false, false, false]; // top, right, bottom, left
  for (let x = 0; x < width; x += 1) {
    if (kept(x)) edges[0] = true;
    if (kept((height - 1) * width + x)) edges[2] = true;
  }
  for (let y = 0; y < height; y += 1) {
    if (kept(y * width)) edges[3] = true;
    if (kept(y * width + width - 1)) edges[1] = true;
  }
  return edges.filter(Boolean).length;
}

/**
 * Shrink the subject by 1 px: any kept pixel with a cleared 4-neighbour is
 * cleared too. The canvas border is treated as subject so a product that
 * legitimately sits on the frame edge is not shaved twice.
 */
function erodeAlpha(alpha, width, height) {
  const out = new Uint8Array(alpha.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      let value = alpha[i];
      if (value > 0) {
        const holeLeft = x > 0 && alpha[i - 1] === 0;
        const holeRight = x < width - 1 && alpha[i + 1] === 0;
        const holeUp = y > 0 && alpha[i - width] === 0;
        const holeDown = y < height - 1 && alpha[i + width] === 0;
        if (holeLeft || holeRight || holeUp || holeDown) value = 0;
      }
      out[i] = value;
    }
  }
  return out;
}

/** Separable ~1.5 px gaussian feather of the alpha channel (clamped edges). */
function featherAlpha(alpha, width, height) {
  const total = width * height;
  const horizontal = new Uint8ClampedArray(total);
  const vertical = new Uint8ClampedArray(total);
  const kernelSum = FEATHER_WEIGHTS.reduce((sum, weight) => sum + weight, 0);

  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      for (let k = -2; k <= 2; k += 1) {
        const sx = x + k < 0 ? 0 : x + k >= width ? width - 1 : x + k;
        sum += alpha[row + sx] * FEATHER_WEIGHTS[k + 2];
      }
      horizontal[row + x] = sum / kernelSum;
    }
  }
  for (let x = 0; x < width; x += 1) {
    for (let y = 0; y < height; y += 1) {
      let sum = 0;
      for (let k = -2; k <= 2; k += 1) {
        const sy = y + k < 0 ? 0 : y + k >= height ? height - 1 : y + k;
        sum += horizontal[sy * width + x] * FEATHER_WEIGHTS[k + 2];
      }
      vertical[y * width + x] = sum / kernelSum;
    }
  }
  return vertical;
}

/**
 * Load → downscale → flood → quality check → erode → feather → webp blob.
 * Rejects with an Error whose message explains which check failed, so the
 * caller can keep its framed studio card and the dev log can say why.
 */
async function buildCutout(src) {
  const image = await loadImage(src);
  const naturalWidth = image.naturalWidth || image.width || 0;
  const naturalHeight = image.naturalHeight || image.height || 0;
  if (!naturalWidth || !naturalHeight) throw new Error('image has no intrinsic size');

  const scale = Math.min(1, MAX_WIDTH / naturalWidth);
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('2d context unavailable');
  context.drawImage(image, 0, 0, width, height);

  let frame;
  try {
    frame = context.getImageData(0, 0, width, height);
  } catch {
    // Cross-origin or otherwise tainted canvas: refuse rather than ship junk.
    throw new Error('canvas is not readable');
  }
  const { data } = frame;

  const { removed, ratio } = floodBackdrop(data, width, height);
  const percent = `${(ratio * 100).toFixed(1)}%`;
  if (ratio < MIN_REMOVED) {
    throw new Error(`removed only ${percent} of the frame (< 15%)`);
  }
  if (ratio > MAX_REMOVED) {
    throw new Error(`removed ${percent} of the frame (> 97%)`);
  }
  const subjectEdges = countSubjectEdges(data, removed, width, height);
  if (subjectEdges > MAX_SUBJECT_EDGES) {
    throw new Error(`kept subject touches ${subjectEdges} canvas edges (> 2)`);
  }

  const total = width * height;
  const alpha = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) alpha[i] = removed[i] ? 0 : data[i * 4 + 3];
  const smoothed = featherAlpha(erodeAlpha(alpha, width, height), width, height);
  for (let i = 0; i < total; i += 1) data[i * 4 + 3] = smoothed[i];
  context.putImageData(frame, 0, 0);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.92));
  if (!blob) throw new Error('canvas.toBlob returned no data');
  return { blob, percent, width, height };
}

/** Create the cache slot for `src` if there is not one yet. */
function entryFor(src) {
  let entry = cache.get(src);
  if (!entry) {
    entry = { blob: null, failed: false, promise: null, url: null, refs: 0 };
    cache.set(src, entry);
  }
  return entry;
}

/** Kick off (or join) the single processing run for `src`. */
function ensureBlob(src, entry) {
  if (entry.blob) return Promise.resolve(entry.blob);
  if (entry.failed) return Promise.resolve(null);
  if (!entry.promise) {
    entry.promise = buildCutout(src)
      .then(({ blob, percent, width, height }) => {
        entry.blob = blob;
        entry.promise = null;
        log(`✓ ${shortName(src)} — removed ${percent} of the frame (${width}×${height})`);
        return blob;
      })
      .catch((error) => {
        entry.failed = true;
        entry.promise = null;
        log(`✗ ${shortName(src)} — ${error.message}; keeping the framed studio card`);
        return null;
      });
  }
  return entry.promise;
}

/**
 * Ask for the cutout of `src`. Resolves with `{ url, failed }`:
 * - `url` — a blob URL of the cutout, already decoded, safe to put straight
 *   into an <img> that is currently showing the original;
 * - `failed` — the quality check rejected it, the caller should keep its
 *   framed studio card.
 *
 * The reference count is raised synchronously, so a caller that unmounts
 * before the idle callback fires still balances out. Blob URLs are only
 * created while somebody holds a reference and are revoked by
 * `releaseCutout` when the last holder goes away; the encoded Blob itself
 * stays cached so the photo is never processed twice.
 */
export function acquireCutout(src) {
  if (typeof src !== 'string' || !src) return Promise.resolve({ url: null, failed: false });
  const entry = entryFor(src);
  entry.refs += 1;
  return new Promise((resolve) => {
    runWhenIdle(() => {
      ensureBlob(src, entry).then((blob) => {
        if (!blob) {
          resolve({ url: null, failed: entry.failed });
          return;
        }
        if (entry.refs <= 0 || cache.get(src) !== entry) {
          // Released while the work was queued: no live consumer, no URL.
          resolve({ url: null, failed: false });
          return;
        }
        if (!entry.url) entry.url = URL.createObjectURL(blob);
        const url = entry.url;
        // Decode once here so callers can swap the <img> without a blank
        // frame between the original and the cutout.
        const probe = new Image();
        probe.onload = () => resolve({ url, failed: false });
        probe.onerror = () => resolve({ url: null, failed: true });
        probe.src = url;
      });
    });
  });
}

/** Drop one reference; revokes the blob URL when the last holder unmounts. */
export function releaseCutout(src) {
  if (typeof src !== 'string' || !src) return;
  const entry = cache.get(src);
  if (!entry) return;
  entry.refs = Math.max(0, entry.refs - 1);
  if (entry.refs === 0 && entry.url) {
    URL.revokeObjectURL(entry.url);
    entry.url = null;
  }
}
