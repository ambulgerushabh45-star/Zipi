import { Boxes, CircleDot, Joystick, ScanEye, Send } from 'lucide-react';
import { CHARACTERISTICS } from '@/data/characteristics';
import { Reveal } from '@/components/motion';

/**
 * Optional icon per characteristic id. Entries added to characteristics.js
 * without an id here still render, using FALLBACK_ICON — so adding or editing
 * a characteristic only ever means editing src/data/characteristics.js.
 */
const ICONS_BY_ID = {
  'compact-fpv-platform': Boxes,
  'one-controller-seven-applications': Joystick,
  'inspect-every-part': ScanEye,
  'enquiry-first': Send,
};

const FALLBACK_ICON = CircleDot;

export default function CompanyCharacteristicsSection() {
  if (!CHARACTERISTICS?.length) return null;

  return (
    <section
      id="company-characteristics"
      className="relative scroll-mt-20 border-t border-[#AAB7C6]/20 bg-[#080D14] py-24 px-5 sm:px-8 text-[#f1f5f9]"
    >
      <div className="mx-auto max-w-7xl">
        <Reveal direction="up" className="mb-10 border-b border-white/10 pb-8">
          <span className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-[#00C8E8]">
            COMPANY CHARACTERISTICS
          </span>
          <h2 className="mt-3 font-display text-3xl sm:text-5xl font-extrabold tracking-tight">
            ZIPI at a glance
          </h2>
        </Reveal>

        {/* 1 column on phones, 2 from sm (640px), 4 from lg (1024px) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CHARACTERISTICS.map((characteristic, index) => {
            const Icon = ICONS_BY_ID[characteristic.id] || FALLBACK_ICON;
            return (
              <Reveal
                key={characteristic.id}
                direction="up"
                delay={index * 0.08}
                className="h-full"
              >
                <div className="glass-card flex h-full flex-col rounded-2xl p-5 transition-colors duration-300 hover:border-[#00C8E8]/40">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#00C8E8]/30 bg-[#00C8E8]/10 text-[#00C8E8]">
                    <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-base font-bold text-[#f1f5f9]">
                    {characteristic.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#AAB7C6]">
                    {characteristic.text}
                  </p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
