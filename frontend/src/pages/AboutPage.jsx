import { motion, useReducedMotion } from 'framer-motion';
import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Users, Globe, Award } from 'lucide-react';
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
          <nav aria-label="About sections" className="mt-8">
            <div className="flex flex-wrap items-center gap-2">
              {SECTION_TABS.map((tab) => {
                let active;
                if (tab.id === 'company') {
                  active = onAboutRoot || location.pathname.startsWith('/about/company');
                } else {
                  active = location.pathname.startsWith(tab.path);
                }
                return (
                  <Link
                    key={tab.id}
                    to={tab.path}
                    aria-current={active ? 'page' : undefined}
                    className={`inline-flex min-h-[44px] items-center rounded-full px-5 text-xs font-bold uppercase tracking-wider transition-colors ${
                      active
                        ? 'bg-gradient-to-r from-[#22d3ee] to-[#0ea5e9] text-[#031018] shadow-[0_0_18px_rgba(34,211,238,0.35)]'
                        : 'border border-white/10 bg-[#0b1a2c]/70 text-[#94a3b8] hover:border-white/25 hover:text-[#f1f5f9]'
                    }`}
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>
      </section>

      {/* Section content */}
      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.22em] text-cyan-400">
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>{activeSection.label}</span>
        </div>

        {/* Company tab content: existing company info + "Meet the people" cards */}
        {activeSection.id === 'company' && (
          <div className="mt-8">
            <h2 className="mt-2 font-display text-2xl font-extrabold text-[#f1f5f9] sm:text-3xl">
              {activeSection.heading}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#94a3b8]">
              {activeSection.intro}
            </p>

            {/* "Meet the people" row of cards */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Link
                to="/about/founders"
                className="rounded-2xl border border-white/10 bg-[#0b1a2c]/70 p-4 text-center transition-colors hover:border-white/25 hover:text-[#f1f5f9]"
                aria-label="Meet the Founders"
              >
                <div className="mb-3">
                  <Users className="h-6 w-6 mx-auto text-cyan-400" />
                </div>
                <h4 className="font-bold text-cyan-300 text-sm">Founders</h4>
                <p className="text-xs text-[#94a3b8] mt-1">Mr. Ashish Jindal & Mr. Yogesh Jindal</p>
              </Link>

              <Link
                to="/about/team"
                className="rounded-2xl border border-white/10 bg-[#0b1a2c]/70 p-4 text-center transition-colors hover:border-white/25 hover:text-[#f1f5f9]"
                aria-label="Meet the Team Members"
              >
                <div className="mb-3">
                  <Users className="h-6 w-6 mx-auto text-cyan-400" />
                </div>
                <h4 className="font-bold text-cyan-300 text-sm">Team Members</h4>
                <p className="text-xs text-[#94a3b8] mt-1">Profiles coming soon.</p>
              </Link>

              <Link
                to="/about/developers"
                className="rounded-2xl border border-white/10 bg-[#0b1a2c]/70 p-4 text-center transition-colors hover:border-white/25 hover:text-[#f1f5f9]"
                aria-label="Meet the Developers"
              >
                <div className="mb-3">
                  <Award className="h-6 w-6 mx-auto text-cyan-400" />
                </div>
                <h4 className="font-bold text-cyan-300 text-sm">Developers</h4>
                <p className="text-xs text-[#94a3b8] mt-1">Profiles coming soon.</p>
              </Link>

              <Link
                to="/about/interns"
                className="rounded-2xl border border-white/10 bg-[#0b1a2c]/70 p-4 text-center transition-colors hover:border-white/25 hover:text-[#f1f5f9]"
                aria-label="Meet the Interns"
              >
                <div className="mb-3">
                  <Users className="h-6 w-6 mx-auto text-cyan-400" />
                </div>
                <h4 className="font-bold text-cyan-300 text-sm">Interns</h4>
                <p className="text-xs text-[#94a3b8] mt-1">Profiles coming soon.</p>
              </Link>
            </div>
          </div>
        )}

        {/* Other tab content: founders, team, developers, interns */}
        {activeSection.id !== 'company' && (
          <div className="mt-8">
            <h2 className="mt-2 font-display text-2xl font-extrabold text-[#f1f5f9] sm:text-3xl">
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
