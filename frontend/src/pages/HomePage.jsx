import { Link } from 'react-router-dom';
import Hero from '@/components/home/Hero';
import ProductSpotlightSection from '@/components/home/ProductSpotlightSection';
import FeaturedDronesSection from '@/components/home/FeaturedDronesSection';
import FeaturedControllersSection from '@/components/home/FeaturedControllersSection';
import PopularAccessoriesSection from '@/components/home/PopularAccessoriesSection';
import DefenceAgriSplit from '@/components/home/DefenceAgriSplit';
import MissionStory from '@/components/home/MissionStory';
import ProductRow from '@/components/common/ProductRow';
import TrustBrandExperience from '@/components/home/TrustBrandExperience';
import CompanyCharacteristicsSection from '@/components/home/CompanyCharacteristicsSection';
import Footer from '@/components/layout/Footer';
import { PrimaryButton, SecondaryButton } from '@/components/ui/Button';
import { Reveal, ScrollDrone } from '@/components/motion';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export default function HomePage({ onOpenShowcase, onReplayIntro, introActive = false }) {
  useDocumentTitle('Home');

  const triggerReplay = () => {
    if (onReplayIntro) onReplayIntro();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('zipi:replay-intro'));
    }
  };

  return (
    <main className="relative bg-[#080D14] text-[#f1f5f9] min-h-screen">
      <ScrollDrone />

      {/* 1. Full-screen Mission Control Hero (DARK #080D14) */}
      {!introActive && <Hero onOpenShowcase={onOpenShowcase} />}

      {/* 2. Spotlight: ZIPI Nano Drone and ZIPI Controller (DARK #080D14) */}
      <ProductSpotlightSection />

      {/* 3. Featured Intelligent Remote Controllers (DARK #101B2B) */}
      <FeaturedControllersSection onOpenShowcase={onOpenShowcase} />

      {/* 4. Featured UAV Drone Platforms — excludes the spotlight products, max 4 cards (LIGHT #F5F8FC) */}
      <FeaturedDronesSection onOpenShowcase={onOpenShowcase} />

      {/* 5. Popular Drone Accessories & Avionics (LIGHT #F5F8FC) */}
      <PopularAccessoriesSection />

      {/* 6. Defence vs Agriculture Sensor Simulator (DARK #080D14) */}
      <DefenceAgriSplit onOpenShowcase={onOpenShowcase} />

      {/* 7. End-to-End Workflow & Waypoint Simulator (LIGHT #E9EEF4) */}
      <MissionStory />

      {/* 8. Certified Airborne & Control Systems Carousel (DARK #101923) */}
      <ProductRow
        id="featured"
        eyebrow="Certified Airborne &amp; Control Systems"
        title="Deployed in Mission-Critical Airspace."
        description="Explore flagship unmanned aerial platforms and controllers engineered for non-weaponized ISR observation and precision agriculture."
        productIds={['compact-fpv', 'zipi-controller']}
      />

      {/* 9. Real Catalog Stat Counters + Marquee Trust Strip (LIGHT #FFFFFF) */}
      <TrustBrandExperience />

      {/* 10. Company characteristics — "ZIPI at a glance" (DARK #080D14) */}
      <CompanyCharacteristicsSection />

      {/* 11. Closing Fleet Deployment CTA (DARK #080D14) */}
      <section id="deploy-cta" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 scroll-mt-20">
        <Reveal direction="up">
          <div className="hud-bracket relative overflow-hidden rounded-3xl border border-cyan-400/40 bg-gradient-to-br from-[#0b1a2c] via-[#08121f] to-[#080D14] p-8 sm:p-14 text-center shadow-[0_0_50px_rgba(0,201,232,0.18)]">
            <span className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-[#00C8E8]">
              READY FOR DEPLOYMENT // MISSION FLEET
            </span>
            <h2 className="mt-3 font-display text-3xl sm:text-5xl font-extrabold text-[#f1f5f9]">
              Configure Your Drone &amp; Control Fleet
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm sm:text-base text-[#94a3b8] leading-relaxed">
              Compare remote controllers, inspect 3D hardware blueprints, or initiate a direct order, dealer application, or enterprise RFP with our supervisors.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <PrimaryButton to="/contact" showArrow shimmer magnetic>
                Talk to Our Team
              </PrimaryButton>
              <SecondaryButton to="/controllers" magnetic>
                Open Controller Finder
              </SecondaryButton>
              <button
                type="button"
                onClick={triggerReplay}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#AAB7C6]/30 bg-white/5 px-5 font-mono text-xs uppercase tracking-wider text-[#F5F8FC] hover:border-[#00C8E8] hover:text-[#00C8E8] transition active:scale-95"
              >
                <span>↺ Replay Cinematic Intro</span>
              </button>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 12. Tactical Zulu Status & Deep Nav Footer (DARK #050b14) */}
      <Footer onReplayIntro={triggerReplay} />
    </main>
  );
}
