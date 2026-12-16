import React from 'react';
import Counter from '@/components/motion/Counter';

const NUMERIC_SPEC_KEYS = [
  'flightTime',
  'range',
  'maxSpeed',
  'weight',
  'payloadCapacity',
  'windResistance',
  'operationalCeiling',
  'battery',
  'batteryLife',
  'transmissionRange',
  'dataRate',
  'latency',
  'rfPower',
  'channels',
  'screenSize',
  'ramStorage',
];

function parseNumericValue(value) {
  if (typeof value === 'number') return value;
  if (!value) return null;

  const cleaned = String(value).replace(/[^\d.-]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

function getUnitSuffix(key, value) {
  const lowerKey = key.toLowerCase();
  const lowerValue = String(value).toLowerCase();

  if (lowerKey.includes('time') || lowerKey.includes('endurance') || lowerKey.includes('life')) {
    if (lowerValue.includes('h')) return ' hrs';
    return ' min';
  }
  if (lowerKey.includes('range') || lowerKey.includes('distance')) return ' km';
  if (lowerKey.includes('speed')) return ' km/h';
  if (lowerKey.includes('weight') || lowerKey.includes('mass')) {
    if (lowerValue.includes('g') && !lowerValue.includes('kg')) return ' g';
    return ' kg';
  }
  if (lowerKey.includes('payload') || lowerKey.includes('capacity')) return ' kg';
  if (lowerKey.includes('ceiling') || lowerKey.includes('altitude')) return ' m';
  if (lowerKey.includes('battery') && !lowerKey.includes('life')) return ' mAh';
  if (lowerKey.includes('rate') || lowerKey.includes('throughput')) return ' Mbps';
  if (lowerKey.includes('latency')) return ' ms';
  if (lowerKey.includes('power') || lowerKey.includes('rf')) return ' W';
  if (lowerKey.includes('channel')) return ' ch';
  if (lowerKey.includes('size') || lowerKey.includes('display') || lowerKey.includes('screen')) return '"';
  if (lowerKey.includes('storage') || lowerKey.includes('memory') || lowerKey.includes('ram')) return ' GB';

  return '';
}

export default function SpecsCounter({ specs, className = '' }) {
  const numericSpecs = Object.entries(specs || {}).filter(([key, value]) => {
    if (!NUMERIC_SPEC_KEYS.some((k) => key.toLowerCase().includes(k.toLowerCase()))) {
      return false;
    }
    return parseNumericValue(value) !== null;
  });

  if (numericSpecs.length === 0) return null;

  return (
    <div className={`grid grid-cols-2 md:grid-cols-3 gap-3 ${className}`}>
      {numericSpecs.map(([key, value]) => {
        const numericValue = parseNumericValue(value);
        if (numericValue === null) return null;

        const unit = getUnitSuffix(key, String(value));
        const label = key
          .replace(/([A-Z])/g, ' $1')
          .replace(/^./, (c) => c.toUpperCase());

        return (
          <div
            key={key}
            className="rounded-xl border border-white/10 bg-white/5 p-3 text-center group"
          >
            <p className="text-[9px] uppercase tracking-wider text-white/50 font-mono mb-1">
              {label}
            </p>
            <Counter
              value={numericValue}
              suffix={unit}
              durationMs={600}
              className="font-display text-lg font-bold text-white tabular-nums group-hover:text-cyan-300 transition-colors"
            />
          </div>
        );
      })}
    </div>
  );
}