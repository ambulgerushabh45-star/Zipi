import { motion, useReducedMotion } from 'framer-motion';
import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Users, Compass, Cpu, Radio, Shield } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { founders, team, developers, interns, SHOW_DEMO_INTERNS } from '@/data/people';
import PersonCard from '@/components/about/PersonCard';
import InternCard from '@/components/about/InternCard';
import Footer from '@/components/layout/Footer';

const SECTIONS = {
  company: {
    id: 'company',
    path: '/about',
    label: 'Company',
    title: 'Company',
    heading: 'ZIPI Drones & Controls',
    intro: 'Company information about ZIPI Drones & Controls, engineered for non-weaponized ISR and precision agriculture.',
    people: [],
  },
  founders: {
    id: 'founders',
    path: '/about/founders',
    label: 'Founders',
    title: 'Founders',
    heading: 'Founders',
    intro: 'Founders of ZIPI Drones & Controls.',
    people: founders,
  },
  team: {
    id: 'team',
    path: '/about/team',
    label: 'Team Members',
    title: 'Team Members',
    heading: 'Team Members',
    intro: 'Team member profiles.',
    people: team,
  },
  developers: {
    id: 'developers',
    path: '/about/developers',
    label: 'Developers',
    title: 'Developers',
    heading: 'Developers',
    intro: 'Developer profiles.',
    people: developers,
  },
  interns: {
    id: 'interns',
    path: '/about/interns',
    label: 'Interns',
    title: 'Interns',
    heading: 'Our interns',
    intro: 'Meet the people learning and building with us.',
    people: interns,
  },
};

const SECTION_TABS = [SECTIONS.company, SECTIONS.founders, SECTIONS.team, SECTIONS.developers, SECTIONS.interns];

export default function AboutPage({ section = 'company' }) {
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const activeSection = SECTIONS[section] || SECTIONS.company;
  // people.js already drops demo interns when SHOW_DEMO_INTERNS is false; the
  // render guard keeps that rule true here as well.
  const sectionPeople =
    activeSection.id === 'interns' && !SHOW_DEMO_INTERNS
      ? activeSection.people.filter((person) => !person.demo)
      : activeSection.people;
  useDocumentTitle(`${activeSection.title} | ZIPI`, undefined, { absolute: true });

  // Redirect short paths to /about/...
  useEffect(() => {
    const shortPaths = {
      '/founders': '/about/founders',
      '/team': '/about/team',
      '/developers': '/about/developers',
      '/interns': '/about/interns',
    };
    if (shortPaths[location.pathname]) {
      navigate(shortPaths[location.pathname], { replace: true });
    }
  }, [location.pathname, navigate]);

  const onAboutRoot = location.pathname === '/about' || location.pathname === '/about/';

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#050b14] pt-24 pb-20 text-[#f1f5f9]">
      {/* Company info header - always shown first */}
      <section className="relative overflow-hidden border-b border-white/10 bg-[#08121f]/60">
        <div className="pointer-events-none absolute inset-0 hero-grid-overlay opacity-40" />
        <div className="relative mx-auto max-w-7xl px-5 py-14 sm:px-8">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.25, ease: 'easeOut' }}
            className="max-w-3xl"
          >
            <span className="text-xs font-mono uppercase tracking-[0.25em] text-cyan-400">
              ABOUT ZIPI
            </span>
            <h1 className="mt-3 font-display text-4xl font-extrabold text-[#f1f5f9] sm:text-5xl">
              About ZIPI Drones & Controls
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#94a3b8] sm:text-base">
              Profiles of the people behind ZIPI Drones & Controls, organized by founders, team members, and interns.
            </p>
          </motion.div>

          {/* Sub-navigation pills */}

        </div>
      </section>

      {/* Mission & capabilities section between About header and Founders */}
      {(activeSection.id === 'company' || activeSection.id === 'founders') && (
        <section className="mx-auto max-w-7xl border-b border-white/10 px-5 py-12 sm:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.25, ease: 'easeOut' }}
              className="lg:col-span-5"
            >
              <span className="font-mono text-xs uppercase tracking-[0.22em] text-cyan-400">
                Who We Are
              </span>
              <h2 className="mt-3 font-display text-2xl font-extrabold text-[#f1f5f9] sm:text-3xl">
                Purpose-built drones and controllers for real-world operations.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#94a3b8]">
                ZIPI Drones &amp; Controls designs and develops unmanned aerial platforms and
                handheld remote control systems focused on precision, reliability, and intuitive
                field operation.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#94a3b8]">
                From compact ducted FPV drones to display-integrated ground controllers, our
                hardware supports agriculture, surveillance, non-weaponized defence observation,
                robotics, and training programs.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              <div className="rounded-2xl border border-white/10 bg-[#0b1a2c]/70 p-5 transition-colors hover:border-cyan-400/30">
                <Compass className="h-5 w-5 text-cyan-400" aria-hidden="true" />
                <h3 className="mt-3 font-display text-base font-bold text-[#f1f5f9]">
                  Drone Platforms
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#94a3b8]">
                  Compact FPV and mission-ready UAV platforms built for agile flight, clear
                  observation, and dependable handling.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0b1a2c]/70 p-5 transition-colors hover:border-cyan-400/30">
                <Radio className="h-5 w-5 text-cyan-400" aria-hidden="true" />
                <h3 className="mt-3 font-display text-base font-bold text-[#f1f5f9]">
                  Handheld Controllers
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#94a3b8]">
                  Ergonomic controllers featuring integrated displays, dual antennas, and modular
                  control layouts tailored for field operators.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0b1a2c]/70 p-5 transition-colors hover:border-cyan-400/30">
                <Shield className="h-5 w-5 text-cyan-400" aria-hidden="true" />
                <h3 className="mt-3 font-display text-base font-bold text-[#f1f5f9]">
                  Multi-Sector Focus
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#94a3b8]">
                  Developed across precision agriculture, surveillance, non-weaponized ISR,
                  robotics, and government or academic projects.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0b1a2c]/70 p-5 transition-colors hover:border-cyan-400/30">
                <Cpu className="h-5 w-5 text-cyan-400" aria-hidden="true" />
                <h3 className="mt-3 font-display text-base font-bold text-[#f1f5f9]">
                  Direct Engineering Support
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#94a3b8]">
                  Enquiry-driven configuration and technical specification sheets matched directly
                  to your mission requirements.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Section content */}
      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.22em] text-cyan-400">
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>{activeSection.id === 'company' ? SECTIONS.founders.label : activeSection.label}</span>
        </div>

        {/* Founders profile cards shown directly on /about and /about/founders */}
        {(activeSection.id === 'company' || activeSection.id === 'founders') && (
          <div className="mt-6">
            <h2 className="font-display text-2xl font-extrabold text-[#f1f5f9] sm:text-3xl">
              {SECTIONS.founders.heading}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#94a3b8]">
              {SECTIONS.founders.intro}
            </p>

            <div className="mt-8 grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {founders.map((person) => (
                <PersonCard key={person.id} person={person} />
              ))}
            </div>
          </div>
        )}

        {/* Other sections: team, developers, interns */}
        {activeSection.id !== 'company' && activeSection.id !== 'founders' && (
          <div className="mt-6">
            <h2 className="font-display text-2xl font-extrabold text-[#f1f5f9] sm:text-3xl">
              {activeSection.heading}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#94a3b8]">
              {activeSection.intro}
            </p>

            {sectionPeople.length === 0 ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.25, ease: 'easeOut' }}
                className="mt-8 rounded-3xl border border-white/10 bg-[#0b1a2c]/90 p-10 text-center shadow-xl"
              >
                <p className="text-sm font-medium text-[#94a3b8]">Profiles coming soon.</p>
              </motion.div>
            ) : (
              <div className="mt-8 grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {sectionPeople.map((person) =>
                  activeSection.id === 'interns' ? (
                    <InternCard key={person.id} intern={person} />
                  ) : (
                    <PersonCard key={person.id} person={person} />
                  ),
                )}
              </div>
            )}
          </div>
        )}
      </section>

      <Footer />
    </div>
  );
}
