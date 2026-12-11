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
 * Generates interactive image hotspots populated solely from real product.specs
 * and showcaseFeatures data (no invented numbers).
 */
export function getProductHotspots(product) {
  if (!product) return [];
  const specs = product.specs || {};
  const isDrone = !product.hardwareType || product.hardwareType === 'drone';

  if (!isDrone) {
    const spots = [];
    if (specs.display || specs.screenSize) {
      spots.push({
        id: 'display',
        label: 'Display',
        tag: 'OPTICAL CONSOLE',
        value: specs.display || specs.screenSize,
        top: '44%',
        left: '50%',
      });
    }
    if (specs.frequency || specs.transmissionRange || specs.dataRate) {
      spots.push({
        id: 'antenna',
        label: 'Antenna / RF',
        tag: 'DATALINK',
        value: [specs.transmissionRange, specs.frequency, specs.dataRate].filter(Boolean).join(' • '),
        top: '18%',
        left: '66%',
      });
    }
    if (specs.batteryLife || specs.powerInput) {
      spots.push({
        id: 'battery',
        label: 'Battery / Power',
        tag: 'POWER SYSTEM',
        value: specs.batteryLife || specs.powerInput,
        top: '74%',
        left: '34%',
      });
    }
    return spots;
  }

  return [
    {
      id: 'camera',
      label: 'Camera',
      tag: 'PAYLOAD OPTICS',
      value: specs.camera || 'Optical sensor module',
      top: '64%',
      left: '48%',
    },
    {
      id: 'gimbal',
      label: 'Gimbal',
      tag: 'STABILIZATION',
      value:
        product.showcaseFeatures?.stabilization?.shortDesc ||
        (specs.payloadCapacity ? `Payload rated: ${specs.payloadCapacity}` : 'Stabilized payload mount'),
      top: '56%',
      left: '37%',
    },
    {
      id: 'battery',
      label: 'Battery',
      tag: 'POWER BAY',
      value: [specs.battery, specs.flightTime ? `Endurance: ${specs.flightTime}` : null]
        .filter(Boolean)
        .join(' • '),
      top: '44%',
      left: '55%',
    },
    {
      id: 'rotors',
      label: 'Rotors',
      tag: 'PROPULSION',
      value: [specs.maxSpeed ? `Max ${specs.maxSpeed}` : null, specs.windResistance]
        .filter(Boolean)
        .join(' • ') || 'Multirotor propulsion',
      top: '27%',
      left: '74%',
    },
    {
      id: 'antenna',
      label: 'Antenna',
      tag: 'C2 LINK',
      value: [specs.range, specs.encryption].filter(Boolean).join(' • ') || 'Telemetry link',
      top: '22%',
      left: '28%',
    },
  ];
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
