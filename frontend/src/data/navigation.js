import { PRODUCTS } from '@/data/products';

const productImage = (id) => PRODUCTS.find((product) => product.id === id)?.image;

export const NAV_ITEMS = [
  {
    id: 'home',
    label: 'Home',
    to: '/',
  },
  {
    id: 'drones',
    label: 'Drones',
    to: '/products?category=uav-drones',
    menu: {
      eyebrow: 'Autonomous Airborne Platforms',
      title: 'Industrial & Tactical UAV Drones',
      links: [
        {
          label: 'View All Drones',
          to: '/products?category=uav-drones',
          tagline: 'Browse the currently published UAV fleet',
          badge: 'Fleet',
          thumbnail: productImage('compact-fpv'),
        },
        {
          label: 'ZIPI Nano Drone',
          to: '/product/compact-fpv',
          tagline: 'Compact ducted-frame FPV drone — front camera, two antennas, four motors, four prop guards',
          badge: 'Compact FPV',
          thumbnail: '/images/products/compact-fpv/front.webp',
        },
      ],
      promo: {
        eyebrow: 'Aerospace Engineering',
        headline: 'Explore the published ZIPI fleet and request full details.',
        image: 'https://images.pexels.com/photos/17854251/pexels-photo-17854251.jpeg?auto=compress&cs=tinysrgb&w=1000',
        imageAlt: 'ZIPI Aerospace industrial UAV platform',
        to: '/products?category=uav-drones',
        cta: 'Explore UAV Platforms',
      },
    },
  },
  {
    id: 'controllers',
    label: 'Remote Controllers',
    to: '/controllers',
    menu: {
      eyebrow: 'Command & Telemetry',
      title: 'Daylight Remote Controllers',
      links: [
        {
          label: 'Controller Hub',
          to: '/controllers',
          tagline: 'Compatibility guidance and controller enquiry support',
          badge: 'Hub',
          thumbnail: productImage('zipi-controller'),
        },
        {
          label: 'Zipi Controller',
          to: '/product/zipi-controller',
          tagline: 'Mission-ready remote controller with daylight-readable touchscreen and encrypted long-range datalink',
          badge: 'NEW',
          thumbnail: productImage('zipi-controller'),
        },
      ],
      promo: {
        eyebrow: 'Daylight Control',
        headline: 'Explore the published ZIPI controller and request full specifications.',
        image: 'https://images.pexels.com/photos/1034812/pexels-photo-1034812.jpeg?auto=compress&cs=tinysrgb&w=1000',
        imageAlt: 'Remote controller ground unit',
        to: '/controllers',
        cta: 'Open Controllers Hub',
      },
    },
  },
  {
    id: 'accessories',
    label: 'Accessories',
    to: '/accessories',
    menu: {
      eyebrow: 'Flight Hardware & Upgrades',
      title: 'UAV Batteries, Payloads & Field Equipment',
      links: [
        {
          label: 'View All Accessories',
          to: '/accessories',
          tagline: 'Accessory and module availability is confirmed on enquiry',
          badge: 'Catalog',
          thumbnail: 'https://images.pexels.com/photos/163100/circuit-circuit-board-resistor-computer-163100.jpeg?auto=compress&cs=tinysrgb&w=400',
        },
        {
          label: 'Contact Enquiry Desk',
          to: '/contact',
          tagline: 'Ask about batteries, propellers, cases, and compatible modules',
          badge: 'Enquiry',
          thumbnail: 'https://images.pexels.com/photos/2582928/pexels-photo-2582928.jpeg?auto=compress&cs=tinysrgb&w=400',
        },
      ],
      promo: {
        eyebrow: 'Mission Readiness',
        headline: 'Accessory options are confirmed with our team on request.',
        image: 'https://images.pexels.com/photos/2582928/pexels-photo-2582928.jpeg?auto=compress&cs=tinysrgb&w=1000',
        imageAlt: 'Drone electronic module and accessories',
        to: '/accessories',
        cta: 'Browse Accessories',
      },
    },
  },
  {
    id: 'applications',
    label: 'Applications',
    to: '/defence',
    menu: {
      eyebrow: 'Mission Domains',
      title: 'Strategic UAV Deployments',
      links: [
        {
          label: 'Defence & Security (Non-Weaponized ISR)',
          to: '/defence',
          tagline: 'Persistent surveillance, perimeter observation, corridor verification & SAR',
          badge: 'Defence ISR',
          thumbnail: '/images/drones/hero-flagship.png',
        },
        {
          label: 'Precision Agriculture & Agronomy',
          to: '/agriculture',
          tagline: 'Variable-rate spraying, crop diagnostics & terrain mapping',
          badge: 'Agronomy',
          thumbnail: '/images/drones/heavy-hex.png',
        },
        {
          label: 'Industrial & Infrastructure Inspection',
          to: '/products?category=commercial',
          tagline: 'Utility grid, solar farm, wind turbine & pipeline inspection',
          badge: 'Inspection',
          thumbnail: '/images/drones/hero-flagship.png',
        },
        {
          label: 'Search and Rescue (SAR)',
          to: '/defence#sar',
          tagline: 'Searchlights, thermal detection & medical cargo drop',
          badge: 'Humanitarian',
          thumbnail: '/images/drones/phantom-white.png',
        },
      ],
      promo: {
        eyebrow: 'Certified Operations',
        headline: 'Lawful Non-Weaponized Surveillance & Sustainable Food Security.',
        image: 'https://images.pexels.com/photos/34182367/pexels-photo-34182367.jpeg?auto=compress&cs=tinysrgb&w=1000',
        imageAlt: 'Agriculture drone spraying over field',
        to: '/agriculture',
        cta: 'View Mission Sectors',
      },
    },
  },
  {
    id: 'about',
    label: 'About ZIPI',
    to: '/about',
  },
  {
    id: 'contact',
    label: 'Contact',
    to: '/contact',
  },
].map((item) => item.menu
  ? {
    ...item,
    menu: {
      ...item.menu,
      links: item.menu.links.filter((link) => {
        const productId = link.to.match(/^\/product\/([^/?#]+)/)?.[1];
        return !productId || PRODUCTS.some((product) => product.id === productId);
      }),
    },
  }
  : item);
