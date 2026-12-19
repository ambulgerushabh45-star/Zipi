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
          tagline: 'Complete certified fleet of non-weaponized ISR and precision agricultural airframes',
          badge: 'Fleet',
          thumbnail: productImage('recon-raven'),
        },
        {
          label: 'Terra Spray X-40',
          to: '/product/terra-spray-x40',
          tagline: '40-liter centrifugal atomization sprayer with ±1.5cm RTK precision terrain following',
          badge: 'Agriculture',
          thumbnail: productImage('terra-spray-x40'),
        },
        {
          label: 'Recon Raven Silent',
          to: '/product/recon-raven',
          tagline: 'Low-noise forward observation airframe for discrete corridor verification',
          badge: 'Tactical',
          thumbnail: productImage('recon-raven'),
        },
        {
          label: 'Guardian Sentry Hex',
          to: '/product/guardian-sentry',
          tagline: 'Heavy-payload 6-rotor endurance platform for 24/7 perimeter geofence monitoring',
          badge: 'Heavy Lift',
          thumbnail: productImage('guardian-sentry'),
        },
      ],
      promo: {
        eyebrow: 'Aerospace Engineering',
        headline: 'Sub-Centimeter RTK Positioning with VectorCore Triple-Sensor Fusion.',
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
          label: 'Controller Hub & Interactive Finder',
          to: '/controllers',
          tagline: 'Interactive 3-step quiz & compatibility matrix to match your airframe',
          badge: 'Interactive',
          thumbnail: productImage('rc-swarm-nexus'),
        },
        {
          label: 'Zipi Controller',
          to: '/product/zipi-controller',
          tagline: 'Mission-ready remote controller with daylight-readable touchscreen and encrypted long-range datalink',
          badge: 'NEW',
          thumbnail: productImage('zipi-controller'),
        },
        {
          label: 'RC Pro Tactical Commander',
          to: '/product/rc-pro-tactical',
          tagline: '2,000-nit ultra-bright touchscreen with AES-256 dynamic frequency hopping',
          badge: 'Tactical',
          thumbnail: productImage('rc-pro-tactical'),
        },
        {
          label: 'RC Touch Lumina 7"',
          to: '/product/rc-touch-lumina',
          tagline: 'Field sunlight-readable display with multi-UAV mission waypoint handoffs',
          badge: 'Handheld',
          thumbnail: productImage('rc-touch-lumina'),
        },
        {
          label: 'RC LongRange-X Commander',
          to: '/product/rc-longrange-x',
          tagline: 'Extended range COFDM datalink console with 8.5-hour hot-swap runtime',
          badge: '25 km LOS',
          thumbnail: productImage('rc-longrange-x'),
        },
      ],
      promo: {
        eyebrow: 'Daylight Control',
        headline: 'Ultra-Low Latency (<28ms) with Frequency-Hopping Anti-Jam Datalinks.',
        image: 'https://images.pexels.com/photos/1034812/pexels-photo-1034812.jpeg?auto=compress&cs=tinysrgb&w=1000',
        imageAlt: 'Remote controller ground unit',
        to: '/controllers',
        cta: 'Open Controller Finder',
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
          tagline: 'High-density LiPo batteries, carbon propellers, RTK base units & charging hubs',
          badge: 'Catalog',
          thumbnail: 'https://images.pexels.com/photos/163100/circuit-circuit-board-resistor-computer-163100.jpeg?auto=compress&cs=tinysrgb&w=400',
        },
        {
          label: 'High-Capacity Solid-State Flight Batteries',
          to: '/accessories?filter=batteries',
          tagline: 'Dual-redundant smart battery packs with thermal self-heating for sub-zero flights',
          badge: 'Power',
          thumbnail: 'https://images.pexels.com/photos/163100/circuit-circuit-board-resistor-computer-163100.jpeg?auto=compress&cs=tinysrgb&w=400',
        },
        {
          label: 'Ground RTK Centimeter Base Station',
          to: '/product/rtk-base-station',
          tagline: 'Multi-constellation GPS/GLONASS/Galileo beacon for ±1.5cm autonomous accuracy',
          badge: 'RTK Sub-Cm',
          thumbnail: 'https://images.pexels.com/photos/2582928/pexels-photo-2582928.jpeg?auto=compress&cs=tinysrgb&w=400',
        },
        {
          label: 'Rugged Pelican Transport Cases',
          to: '/accessories?filter=cases',
          tagline: 'IP67 water-tight custom laser-cut foam transport solutions for airframes & GCS',
          badge: 'IP67',
          thumbnail: 'https://images.pexels.com/photos/1779487/pexels-photo-1779487.jpeg?auto=compress&cs=tinysrgb&w=400',
        },
      ],
      promo: {
        eyebrow: 'Mission Readiness',
        headline: 'Field-Swappable High-Drain Batteries with Integrated Thermal Management.',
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
          tagline: 'Variable-rate 40L spraying, 5-band NDVI diagnostics & terrain mapping',
          badge: 'Agronomy',
          thumbnail: '/images/drones/heavy-hex.png',
        },
        {
          label: 'Industrial & Infrastructure Inspection',
          to: '/products?category=commercial',
          tagline: 'Utility grid, solar farm, wind turbine & pipeline thermal inspection',
          badge: 'Inspection',
          thumbnail: '/images/drones/hero-flagship.png',
        },
        {
          label: 'Search and Rescue (SAR)',
          to: '/defence#sar',
          tagline: 'High-intensity searchlights, thermal human detection & medical cargo drop',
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
