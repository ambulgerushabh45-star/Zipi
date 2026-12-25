// How to add a person later: it requires only editing THIS FILE (append an
// object to `founders`, `team`, or `interns` below) plus dropping the square
// photo into frontend/public/images/people (then reference it as
// "/images/people/<filename>"). No other code changes are required.
// Each person: { id, name, role, bio, image, links }
//   - bio: "" hides the bio paragraph
//   - image: null shows the dark silhouette placeholder
//   - links: [] hides the link icons; otherwise href-string or { label, href }
//
// HOW TO ADD AN INTERN
// --------------------
// 1. Append an object to `realInterns` below (real entries always list before
//    the demo entries). Shape:
//      { id, name, role, avatar, certificate,
//        links: { linkedin: "", github: "" } }
//    Every field except `id` may be "" or null — the card hides whatever is
//    missing and shows a muted placeholder instead.
//    Add LinkedIn/GitHub as https URLs in links.linkedin / links.github (interns only).
// 2. Photo and certificate files go in frontend/public/images/people/interns/
//    named <id>.webp (photo) and <id>-certificate.webp (certificate), then
//    reference them as "/images/people/interns/<id>.webp" and
//    "/images/people/interns/<id>-certificate.webp".
// 3. Nothing else changes: the About page renders each intern with InternCard.
//    Keep SHOW_DEMO_INTERNS true while the demo placeholders are useful; set it
//    to false to hide them (the Interns tab then shows "Profiles coming soon.").

export const founders = [
  {
    id: 'ashish-jindal',
    name: 'Mr. Ashish Jindal',
    role: 'Founder',
    bio: '',
    image: null,
    links: {
      linkedin: '',
      github: '',
      instagram: '',
    },
  },
  {
    id: 'yogesh-jindal',
    name: 'Demo',
    role: 'Founder',
    bio: '',
    image: null,
    links: {
      linkedin: '',
      github: '',
      instagram: '',
    },
  },
];

export const team = [];

export const developers = [];

// Demo profiles below stand in until real intern profiles exist. Set to false
// and the demo entries are not shown at all (empty state takes over).
export const SHOW_DEMO_INTERNS = true;

const realInterns = [];

const demoInterns = [
  {
    id: 'demo-intern-1',
    demo: true,
    name: 'Aarav Mehta',
    role: 'Software Intern',
    avatar: '/images/people/interns/demo-intern-1.svg',
    certificate: '/images/people/interns/demo-intern-1-certificate.svg',
    links: {
      linkedin: 'https://www.linkedin.com/',
      github: 'https://github.com/',
    },
  },
  {
    id: 'demo-intern-2',
    demo: true,
    name: '',
    role: 'Software Intern',
  },
  {
    id: 'demo-intern-3',
    demo: true,
    name: '',
    role: 'Software Intern',
  },
];

// Real entries are listed before demo ones; demo entries only ship while the
// flag above is true.
export const interns = SHOW_DEMO_INTERNS ? [...realInterns, ...demoInterns] : [...realInterns];
