const SPEC_KEY_META = {
  camera: { label: 'Optical / Camera Payload', unit: 'Sensor Spec', group: 'Payload & Optics' },
  battery: { label: 'Flight Battery Pack', unit: 'mAh / Chemistry', group: 'Power & Propulsion' },
  batteryLife: { label: 'Runtime / Endurance', unit: 'Hours', group: 'Power & Propulsion' },
  powerInput: { label: 'Power Input', unit: 'Voltage / Supply', group: 'Power & Propulsion' },
  flightTime: { label: 'Max Flight Endurance', unit: 'Minutes', group: 'Flight Performance' },
  range: { label: 'Operational Link Range', unit: 'km', group: 'Comms & Navigation' },
  transmissionRange: { label: 'RF Transmission Range', unit: 'km', group: 'Comms & Navigation' },
  maxSpeed: { label: 'Maximum Airspeed', unit: 'km/h', group: 'Flight Performance' },
  payloadCapacity: { label: 'Max Payload Capacity', unit: 'kg', group: 'Payload & Optics' },
  windResistance: { label: 'Wind Tolerance', unit: 'Beaufort / m/s', group: 'Flight Performance' },
  operationalCeiling: { label: 'Service Ceiling', unit: 'm MSL', group: 'Flight Performance' },
  weight: { label: 'System Weight', unit: 'kg / g', group: 'Airframe & Build' },
  formFactor: { label: 'Physical Dimensions', unit: 'mm', group: 'Airframe & Build' },
  ingressProtection: { label: 'Ingress Protection', unit: 'IP Rating', group: 'Airframe & Build' },
  operatingTemp: { label: 'Operating Temperature', unit: '°C', group: 'Airframe & Build' },
  encryption: { label: 'Link Security', unit: 'Cipher', group: 'Comms & Navigation' },
  frequency: { label: 'RF Operating Band', unit: 'GHz / MHz', group: 'Comms & Navigation' },
  dataRate: { label: 'Data Throughput', unit: 'Mbps', group: 'Comms & Navigation' },
  latency: { label: 'Control Latency', unit: 'ms', group: 'Comms & Navigation' },
  rfPower: { label: 'RF Output Power', unit: 'W / dBm', group: 'Comms & Navigation' },
  gnssConstellations: { label: 'GNSS Constellations', unit: 'Satellite Nav', group: 'Comms & Navigation' },
  channels: { label: 'Control Channels', unit: 'Channels', group: 'C2 Interface' },
  display: { label: 'Integrated Display', unit: 'Size / Nits', group: 'C2 Interface' },
  screenSize: { label: 'Console Display', unit: 'Resolution', group: 'C2 Interface' },
  processor: { label: 'Compute Processor', unit: 'CPU', group: 'C2 Interface' },
  ramStorage: { label: 'Memory & Storage', unit: 'GB / TB', group: 'C2 Interface' },
  os: { label: 'Operating System', unit: 'Firmware / OS', group: 'C2 Interface' },
  interfaces: { label: 'I/O Interfaces', unit: 'Ports', group: 'C2 Interface' },
};

function formatSpecKeyFallback(key) {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (c) => c.toUpperCase());
}

/**
 * Counts spec fields whose value is still the explicit "To be confirmed" placeholder.
 */
export function countUnconfirmedSpecs(specs = {}) {
  return Object.values(specs || {}).filter(
    (value) => String(value ?? '').trim().toLowerCase() === 'to be confirmed'
  ).length;
}

/**
 * The Nano drone's photo path. It belongs to the Nano only: products that
 * carry it as a stand-in have no photo of their own and get the neutral
 * placeholder instead of another product's image.
 */
const NANO_PHOTO = '/images/products/compact-fpv/front.webp';

/**
 * Primary image for every card surface (home rows, listing, search, related,
 * wishlist, cart, compare): the product's own `cardImage` override when it
 * declares one, else its own first view, else its own first `images` entry,
 * else its own `image`. Returns null when the product has no photo of its own
 * so the caller renders the neutral placeholder.
 */
export function getProductCardImage(product) {
  if (!product) return null;
  const override = typeof product.cardImage === 'string' ? product.cardImage.trim() : '';
  const views = Array.isArray(product.views)
    ? product.views.filter((view) => view && typeof view.src === 'string' && view.src.trim())
    : [];
  const images = Array.isArray(product.images)
    ? product.images.filter((src) => typeof src === 'string' && src.trim())
    : [];
  const ownImage = typeof product.image === 'string' ? product.image.trim() : '';
  const resolved =
    override ||
    (views.length > 0 ? views[0].src : images.length > 0 ? images[0] : ownImage);
  if (!resolved) return null;
  if (resolved === NANO_PHOTO && product.id !== 'compact-fpv') return null;
  return resolved;
}

/**
 * Photo packs that ship white-background studio shots (every render and
 * prototype photo in public/images/products/zipi-controller/ is a fully
 * opaque PNG on a white backdrop). Those photos get the framed studio-card
 * treatment (rounded corners, thin cyan/white border, soft inner shadow, a
 * subtle glow underneath) so they never read as a raw white rectangle on the
 * dark page; every other product keeps the dark stage untouched.
 * The legacy `.jpeg` fallback in the same folder is deliberately excluded —
 * it is not part of the white-background pack.
 */
const STUDIO_CARD_PACK = '/images/products/zipi-controller/';
export function wantsStudioCard(src) {
  return (
    typeof src === 'string' &&
    src.endsWith('.png') &&
    src.includes(STUDIO_CARD_PACK)
  );
}

/* --------------------------------------------------------------------- *
 * Backdrop analysis: a quick8×8 downsample of the image decides whether  *
 * its edges are a white studio backdrop, transparent, or something else. *
 * Results are cached per src so each photo is only decoded once.         *
 * --------------------------------------------------------------------- */
const BACKDROP_CACHE = new Map();
export const BACKDROP_WHITE = 'white';
export const BACKDROP_TRANSPARENT = 'transparent';
export const BACKDROP_OTHER = 'other';

export function getCachedBackdrop(src) {
  return typeof src === 'string' ? BACKDROP_CACHE.get(src) || null : null;
}

export function analyzeImageBackdrop(src) {
  if (typeof src !== 'string' || !src) return Promise.resolve(BACKDROP_OTHER);
  const cached = BACKDROP_CACHE.get(src);
  if (cached) return Promise.resolve(cached);
  // JPEG cannot carry alpha and this pack's only JPEG is excluded from the
  // card treatment anyway, so there is nothing to analyse.
  if (/\.jpe?g$/i.test(src)) {
    BACKDROP_CACHE.set(src, BACKDROP_OTHER);
    return Promise.resolve(BACKDROP_OTHER);
  }
  return new Promise((resolve) => {
    const done = (value) => {
      BACKDROP_CACHE.set(src, value);
      resolve(value);
    };
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      try {
        const width = image.naturalWidth;
        const height = image.naturalHeight;
        if (!width || !height) return done(BACKDROP_OTHER);
        const size = 8;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return done(BACKDROP_OTHER);
        ctx.drawImage(image, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        const last = size - 1;
        const points = [
          [0, 0], [last, 0], [0, last], [last, last],
          [last >> 1, 0], [last >> 1, last], [0, last >> 1], [last, last >> 1],
        ];
        let transparent = 0;
        let bright = 0;
        for (const [x, y] of points) {
          const i = (y * size + x) * 4;
          if (data[i + 3] < 24) transparent += 1;
          else if (data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235) bright += 1;
        }
        if (transparent > 0) return done(BACKDROP_TRANSPARENT);
        if (bright >= 6) return done(BACKDROP_WHITE);
        return done(BACKDROP_OTHER);
      } catch {
        return done(BACKDROP_OTHER);
      }
    };
    image.onerror = () => done(BACKDROP_OTHER);
    image.src = src;
  });
}

/**
 * Should this photo be framed in the studio card on the dark stage?
 *
 * - manifest `background: "transparent"` never gets a card;
 * - manifest `background: "white"` gets one unless the file itself turns out
 *   to be transparent (analysis still pending → assume the manifest);
 * - no manifest background: only photos from the white studio pack get a
 *   card, and only while the analysis says they really are white-backed —
 *   so every other product (the Nano Drone, for example) is untouched.
 */
export function shouldFrameStudioPhoto(src, background, backdrop) {
  if (background === 'transparent') return false;
  if (background === 'white') return backdrop !== BACKDROP_TRANSPARENT;
  if (wantsStudioCard(src)) return backdrop === null || backdrop === BACKDROP_WHITE;
  return false;
}

/**
 * Products promoted in the home Spotlight section; the featured drone row
 * excludes them so they are not shown twice.
 */
export const SPOTLIGHT_PRODUCT_IDS = ['compact-fpv', 'zipi-controller'];

/**
 * Badge a card may show. Claims the catalog must never make are filtered at
 * render time (data untouched): CERTIFIED, BEST SELLER, MILITARY-GRADE,
 * INDUSTRIAL-GRADE, ENTERPRISE. Every other badge stays.
 */
const BLOCKED_BADGES = ['certified', 'bestseller', 'militarygrade', 'industrialgrade', 'enterprise'];

export function getCardBadge(product) {
  const badge = product?.badge;
  if (typeof badge !== 'string' || !badge.trim()) return null;
  const normalized = badge.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (BLOCKED_BADGES.some((blocked) => normalized.includes(blocked))) return null;
  return badge.trim();
}

/**
 * Products with 4+ unconfirmed fields show one request card instead of a grid
 * of placeholder boxes. Products with real specs keep the standard grid.
 */
export function shouldRequestSpecSheet(specs = {}) {
  return countUnconfirmedSpecs(specs) >= 4;
}

/**
 * Groups product.specs into labeled engineering sections with units,
 * strictly using values already present in product.specs.
 */
export function getGroupedSpecs(specs = {}) {
  const groups = new Map();
  Object.entries(specs).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    const meta = SPEC_KEY_META[key] || {
      label: formatSpecKeyFallback(key),
      unit: 'Spec',
      group: 'Additional Parameters',
    };
    if (!groups.has(meta.group)) {
      groups.set(meta.group, []);
    }
    groups.get(meta.group).push({
      key,
      label: meta.label,
      unit: meta.unit,
      value: String(value),
    });
  });

  return Array.from(groups.entries()).map(([group, rows]) => ({ group, rows }));
}

/**
 * Returns only confirmed spec values (drops empty and "To be confirmed" placeholders).
 */
function confirmedValues(values = []) {
  return values
    .map((value) => (value === undefined || value === null ? '' : String(value).trim()))
    .filter((value) => value !== '' && value.toLowerCase() !== 'to be confirmed');
}

/**
 * Generates interactive image hotspots populated solely from confirmed
 * product.specs and showcaseFeatures data (no invented numbers or placeholders).
 */
export function getProductHotspots(product) {
  if (!product) return [];
  const specs = product.specs || {};
  const isDrone = !product.hardwareType || product.hardwareType === 'drone';

  if (!isDrone) {
    const spots = [];
    const display = confirmedValues([specs.display, specs.screenSize]);
    if (display.length) {
      spots.push({
        id: 'display',
        label: 'Display',
        tag: 'OPTICAL CONSOLE',
        value: display.join(' • '),
        top: '44%',
        left: '50%',
      });
    }
    const antenna = confirmedValues([specs.transmissionRange, specs.frequency, specs.dataRate]);
    if (antenna.length) {
      spots.push({
        id: 'antenna',
        label: 'Antenna / RF',
        tag: 'DATALINK',
        value: antenna.join(' • '),
        top: '18%',
        left: '66%',
      });
    }
    const battery = confirmedValues([specs.batteryLife, specs.powerInput]);
    if (battery.length) {
      spots.push({
        id: 'battery',
        label: 'Battery / Power',
        tag: 'POWER SYSTEM',
        value: battery.join(' • '),
        top: '74%',
        left: '34%',
      });
    }
    return spots;
  }

  const spots = [];

  const camera = confirmedValues([specs.camera]);
  if (camera.length) {
    spots.push({
      id: 'camera',
      label: 'Camera',
      tag: 'PAYLOAD OPTICS',
      value: camera.join(' • '),
      top: '64%',
      left: '48%',
    });
  }

  const gimbal = confirmedValues([
    product.showcaseFeatures?.stabilization?.shortDesc,
    specs.payloadCapacity ? `Payload rated: ${specs.payloadCapacity}` : null,
  ]);
  if (gimbal.length) {
    spots.push({
      id: 'gimbal',
      label: 'Gimbal',
      tag: 'STABILIZATION',
      value: gimbal.join(' • '),
      top: '56%',
      left: '37%',
    });
  }

  const battery = confirmedValues([
    specs.battery,
    confirmedValues([specs.flightTime]).length ? `Endurance: ${specs.flightTime}` : null,
  ]);
  if (battery.length) {
    spots.push({
      id: 'battery',
      label: 'Battery',
      tag: 'POWER BAY',
      value: battery.join(' • '),
      top: '44%',
      left: '55%',
    });
  }

  const rotors = confirmedValues([
    confirmedValues([specs.maxSpeed]).length ? `Max ${specs.maxSpeed}` : null,
    specs.windResistance,
  ]);
  if (rotors.length) {
    spots.push({
      id: 'rotors',
      label: 'Rotors',
      tag: 'PROPULSION',
      value: rotors.join(' • '),
      top: '27%',
      left: '74%',
    });
  }

  const antenna = confirmedValues([specs.range, specs.encryption]);
  if (antenna.length) {
    spots.push({
      id: 'antenna',
      label: 'Antenna',
      tag: 'C2 LINK',
      value: antenna.join(' • '),
      top: '22%',
      left: '28%',
    });
  }

  return spots;
}

export function parseNumericMetric(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.replace(/,/g, '');
  const match = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const val = parseFloat(match[1]);
  if (Number.isNaN(val)) return null;
  // Convert grams to kg when comparing weights
  if (/\bg\b/i.test(cleaned) && !/\bkg\b/i.test(cleaned)) {
    return val / 1000;
  }
  // Convert hours to minutes when comparing endurance
  if (/\bhour/i.test(cleaned)) {
    return val * 60;
  }
  return val;
}

export function getRangeValueKm(product) {
  return parseNumericMetric(product?.specs?.range || product?.specs?.transmissionRange || '') ?? 0;
}

/**
 * Returns an array of products that are not hidden.
 * Excludes products with hidden: true.
 * The compact-fpv drone and zipi-controller are always visible.
 */
export function getVisibleProducts(products) {
  if (!products) return [];
  return products.filter(
    (product) => {
      const isCompactFpv = product.id === 'compact-fpv';
      const isZipiController = product.id === 'zipi-controller';
      // Always show compact-fpv and zipi-controller
      if (isCompactFpv || isZipiController) return true;
      // Hide all other products with hidden: true
      return !product.hidden;
    }
  );
}
