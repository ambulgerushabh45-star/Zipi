HANDOFF SNAPSHOT
===============

1. Product: ZIPI Compact FPV (id: compact-fpv)
   - Published: true, Demo: false
   - Category: fpv, SubCategory: Compact Ducted FPV
   - Views: front, angle, top (transparent WebP, 1600px square)
   - Cinematic: reveal effect with ripple, dive, hologram, HUD draw-in
   - Hotspots: 7 on front, 5 on angle, 7 on top (percentage-based x,y)
   - Visible parts: front camera, two antennas, four motors, four prop guards, battery connector, 3D-printed top cover

2. HudViewer component: src/components/product/HudViewer.jsx
   - 3-view tab bar (Front, Angle, Top) with crossfade transitions
   - Pulsing hotspot markers with connector lines to HUD cards
   - DEV-ONLY: ?editHotspots=1 enables coordinate logging on click
   - Respects prefers-reduced-motion (skips blur/filter/ripple)
   - Lazy-loads first view, reserves aspect ratio [4/3]

3. Navigation: NAV_ITEMS updated with Compact FPV link in Drones dropdown
   - Links to /product/compact-fpv

4. Product detail: ShowcasePage handles /product/compact-fpv
   - Features strip of plain chips (front camera, two antennas, four motors, four prop guards, battery connector, 3D-printed top cover)
   - ?type=order&product=compact-fpv link wired to enquiry form

5. Spec fields still "To be confirmed": camera, battery, range, maxSpeed, weight, flightTime

6. Manual test list:
   - Verify product appears in ProductsPage with fpv category filter
   - Verify product detail page loads at /product/compact-fpv
   - Verify tab bar switches Front/Angle/Top views
   - Verify hotspot clicking opens HUD card with correct label/text
   - Verify DEV-ONLY: ?editHotspots=1 shows x,y percentages on image click
   - Verify prefers-reduced-motion skips dive/blur/filter effects
   - Verify mobile layout stacks spec cards under product
   - Verify 390px width cards stack horizontally without overflow

7. Files changed:
   - frontend/src/data/products.js (added compact-fpv product entry)
   - frontend/src/components/product/HudViewer.jsx (new component)
   - frontend/src/data/navigation.js (added Compact FPV link to drones menu)
   - frontend/src/pages/ShowcasePage.jsx (added Features strip of plain chips)

8. No new packages installed. Only React, TailwindCSS, and framer-motion used.
   No .env files read. No servers started. No commits/pushed.

---

HANDOFF SNAPSHOT (Phase 2 — 2026-12-20)
======================================
1. Product: ZIPI Nano Drone (id: compact-fpv) — enquiryOnly: true, category: fpv, subCategory: Compact Ducted FPV, cinematic: 'reveal', published: true, demo: false, price ₹1,000 INR; square 1600x1600 transparent WebP photos in frontend/public/images/products/compact-fpv/ (front.webp, angle.webp, top.webp) — unchanged paths; originals in zipi-fpv-75/ untouched.
2. RevealCinematic: frontend/src/components/showcase/RevealCinematic.jsx — ~0.7s dive (scale 1.15, blur 6px, letterbox, light sweep) → ~1.2s hologram conversion with ONE shared SVG filter (feColorMatrix, feConvolveMatrix, feMorphology, feGaussianBlur, feMerge) + Photo/Hologram toggle → ~1s HUD draw-in (stroke-dashoffset ring/brackets/leader lines, card slide, SpecsCounter numeric-only) → idle parallax, pulsing numbered hotspots, 8s scan paused when tab hidden or offscreen.
3. Wiring: App.jsx and ShowcasePage.jsx lazy-load RevealCinematic when product.cinematic === 'reveal' (pointer origin passed for initial ripple) and keep CinematicShowcase untouched for all other products; Compact FPV no longer crashes CinematicShowcase.
4. Pointer FX: desktop fine-pointer non-touch only — click ripple + neon comet; none on phones/touch; prefers-reduced-motion, saveData, slowConnection or low hardware → static cyan-tint crossfade, no blur/filter/parallax/ripple/comet.
5. Close paths: Back, X, Escape and browser Back (history pushState/popstate guard) reverse in ~0.5s and useFocusTrap restores focus to the previously focused element; Send Enquiry navigates to /contact?type=order&product=compact-fpv.
6. Enquiry-only commerce: only Send Enquiry / Request Quote CTAs; Add to cart, Buy now, compare, stock, rating, reviews, colors, dealer blocks hidden; ShopProvider blocks enquiryOnly add-to-cart and compare (and filters persisted compare); all specs remain "To be confirmed" — no invented numbers; no third-party brands.
7. Viewers/layout: HudViewer (3-view Front/Angle/Top tabs) wired in ShowcasePage, QuickViewModal and WishlistPage uses ProductCardImage; 390px cards stack with no horizontal overflow; changed/new files: App.jsx, ShowcasePage.jsx, ProductsPage.jsx, ShopProvider.jsx, RevealCinematic.jsx, HudViewer.jsx, products.js, navigation.js, QuoteModal.jsx, CompareTray.jsx, ProductCard.jsx, QuickViewModal.jsx, StarRating.jsx, DroneRender.jsx, format.js, VerifyEmailLink.jsx, WishlistPage.jsx.
8. Verification: `npm run lint` → clean (eslint, no errors/warnings); `npm run build` → ✓ 2023 modules transformed, built in 4.84s, emits RevealCinematic-YCS6GE9n.js (20.87 kB), HudViewer-BEpP5_RM.js (10.71 kB), SpecsCounter-BbRcewER.js, CinematicShowcase-dZNRC7fA.js; no browser/DevTools run (manual visual QA pending); no new packages, no .env read, no servers started, no commits/pushes.

---

HANDOFF SNAPSHOT (Phase 3 — 2026-12-20)
======================================
1. Product data preserved: ZIPI Nano Drone (id: compact-fpv) — name, enquiryOnly: true, price 1000 INR → ₹1,000, specs all "To be confirmed"; views schema [{id,label,src}] = front/angle/top; new hotspots schema [{id,view,x,y,label,text}] = 20 photo-visible hotspots (7 front, 5 angle, 8 top); exported hasProductViews(product) in products.js.
2. Unified RevealCinematic (frontend/src/components/showcase/RevealCinematic.jsx): outer productId resolver + keyed RevealExperience; mode="modal"|"page", initialView, origin, onClose; page mode full-width with "Back to catalog" and ?view=front|angle|top URL sync (history-safe); data-driven view selector bar under stage with numbered indicator, keyboard ←/→, touch swipe, wheel/pinch zoom 1–2.5x, ≥5-view drag-to-rotate scrubbing; Photo/Hologram toggle in every view; hotspots filtered per view; enquiry-only price card + Send Enquiry; modal keeps focus trap/history guard/ripple/comet.
3. Routing/wiring: App.jsx openShowcase + showcaseIsReveal use hasProductViews; ShowcasePage resolves getProduct(useParams) first render with not-found fallback (no PRODUCTS[0]), renders page-mode RevealCinematic for view products and legacy page keyed by id for all others; QuickViewModal branches view products to modal RevealCinematic; ProductGallery uses views and click/zoom opens reveal at current view (/product/:id?view=…) with no photo lightbox for view products, legacy lightbox kept for others; unused HudViewer.jsx deleted.
4. Realism (all off on prefers-reduced-motion/low-power): contact-shadow ellipse with inverse idle float, faint flipped/masked/blurred floor reflection, ±4px float, pointer 3D perspective tilt (1100px), opt-in touch device tilt default off (permission requested on tap), specular band masked by same WebP (6s sweep + pointer follow), blurred scaled bloom copy, 16 two-depth dust particles paused offscreen/hidden, CSS vignette + film grain (.zipi-film-grain in index.css), soft lens glint on front-camera only in Photo mode; no propeller animation or invented parts.
5. Enquiry-only everywhere: compact-fpv shows price + Send Enquiry only, no cart/price-buy/stock/shipping/review blocks on Reveal, ProductsPage cards, ProductCard, QuickViewModal, WishlistPage or legacy ShowcasePage branch.
6. Entry points all converge on the same reveal: nav link data/navigation.js:49 (MegaMenuPanel.jsx:70, MobileMenu.jsx:92) → page; direct /product/:id App.jsx:116 → ShowcasePage.jsx:82-125; ProductsPage.jsx:335 image, :364-369 Quick View, :371 View Specs, :379 name, :506 Eye; ProductCard.jsx:48-53 image, :142-149 Quick View, :150-157 Details, :173-179 name (incl. ShowcasePage.jsx:909 related cards); WishlistPage.jsx:57,61,72; ControllersPage.jsx:619 matrix link; ProductGallery.jsx:42-52/:123/:165 → reveal at current view; generic onOpenShowcase callers in Hero/Home/Defence/Agriculture controllers/drones keep legacy path for non-view products.
7. 390px layout: single-column grid with stage + selector first and HUD cards stacked below, min-h-11 wrapping view buttons, min-w-0/break-words cards/rows, overflow-x-hidden page shell + html/body overflow-x clip; verified by code audit only.
8. Verification: `npm run lint` → clean (eslint ., no errors/warnings); `npm run build` → ✓ 2022 modules transformed, built in 7.77s, RevealCinematic-DbC7Vp87.js 34.31 kB (gzip 9.90 kB), ShowcasePage-DRNo6HcW.js, ProductsPage-FRTCZbha.js, index-Cl0X2btO.css; formatPrice(1000,'INR') → ₹1,000; no browser/DevTools available (visual QA pending); no packages added, no .env read, no servers started, no commits/pushes.

---

HANDOFF SNAPSHOT (Phase 4 — 2026-12-20)
======================================
1. Two-stage flow for products with views: `/product/:id` routes to lazy `ProductPhotoPage` (Stage 1 dark photo stage, radial glow, 1:1 object-contain transparent WebP, CSS contact shadow + idle float, pointer tilt on fine desktop only, name/subtitle "Compact ducted FPV drone"/price/ENQUIRY ONLY/Send Enquiry `/contact?type=order&product=id`, parts chips, Front/Angle/Top view thumbnails with crossfade, "Click the drone to inspect" + Inspect, breadcrumb, Back to catalog); clicking photo/Inspect or loading `?reveal=1` mounts lazy `RevealCinematic mode="stage2" defaultMode="photo"` (Stage 2).
2. Stage 2 click reveal: `?reveal=1` URL entry, ripple ring at pointer origin, quick dive scale 1.12 + blur 8px + light sweep, single scan-line pass, then existing interactive reveal (hotspots, view selector, HUD info cards, Photo/Hologram toggle; Photo default, Hologram only on explicit toggle); Back/Escape/browser Back close Stage 2 to Stage 1 (next Back returns to catalog) and focus returns to the stage photo; `?view=` preserved alongside `reveal=1`.
3. Angle details: new shared `src/components/product/AngleDetailsSection.jsx` mounted below the Stage 1 stage area and below the Stage 2 view selector; cards follow `product.views` order (extra views auto), each with small photo, label, factual one-line caption, and "Visible in this view" labels filtered from `product.hotspots` for that view only; real headings/aria-expanded/current/controls, active card highlighted, scrolls into view on selection, selecting changes stage view, phones stack with active card first (`order-first`).
4. Data: `products.js` compact-fpv `views` gained factual photo-visible captions only (`front`, `angle`, `top`); `views:[{id,label,src,caption?}]` and 20 `hotspots` unchanged; specs still "To be confirmed"; no invented specs/prices/ratings/claims.
5. Routing: every entry point now navigates to `/product/:id` for products with views instead of opening an overlay — `App.jsx:60-67` `openShowcase` (all onOpenShowcase callers: Home/Hero/featured/Defence/Agriculture/catalog cards/Wishlist), `ProductsPage.jsx:336` image click, `:365-372` Quick View button navigates, `:511` Eye; `ProductCard.jsx:48-53` image Link, `:146-155` Quick View navigates for views, `:158-165` Details Link, `:181-187` name Link; `QuickViewModal.jsx:37-39` view products redirect with `<Navigate>`; `WishlistPage.jsx:20-27` `openProduct` helper + `:66/:70/:81` handlers; `ProductGallery.jsx:41-47` view-product click/zoom always navigates `/product/:id?view=` (removed `onOpenReveal` prop escape hatch); nav dropdown already `/product/compact-fpv`; non-view products keep legacy modal/page behavior.
6. Dev-only aid: `?editHotspots=1` re-added in `RevealCinematic.jsx:160-161,714-730,1581-1607` (DEV only) logging `{view,x,y}` percentages on stage click and showing marker/readout; keyboard ←/→, touch swipe, pinch/wheel zoom, view selector, hotspot cards, reduced-motion/low-power static paths preserved.
7. 390px layout: `ProductPhotoPage` single-column stage then summary then Angle details; `min-w-0`, `break-words`, `flex-wrap`, `overflow-x-hidden` page shells, thumb-sized min-h-11/12 Inspect/view/Send Enquiry buttons; Angle cards stack single column with active first; Stage 2 HUD cards and selector stack; code-audit only (no browser/DevTools available).
8. Verification: `npm run lint` → clean (eslint ., 0 errors/0 warnings); `npm run build` → ✓ 2024 modules transformed, built in 4.97s (ProductPhotoPage-CEqeQ-fX.js 16.45 kB, RevealCinematic-hiFtTK3A.js 37.58 kB, ShowcasePage-D_4j7k96.js, ProductsPage-DGhlg-t4.js); `.zipi-stage-float`/`.zipi-stage-shadow` present in emitted CSS; no browser/DevTools run (manual visual/390px QA pending); no new packages, no `.env` read, no servers started, no commits/pushes; `ECC-reference`, `IntroVideo.jsx`, `useDeviceProfile.js` and `Hero.jsx` untouched.

---

HANDOFF SNAPSHOT (Phase 5 — 2026-12-20)
======================================
1. Portal reveal & header: `RevealCinematic` stage2/modal now renders via `createPortal(..., document.body)` as `fixed inset-0 h-[100dvh] z-[200]` (above site header `z-50`) with inline `env(safe-area-inset-*)` padding, body scroll lock, `useFocusTrap`, own top bar and internal scroll; desktop top bar has Back, product name, Photo/Hologram toggle, price and Close, while ≤640px (`isPhone` matchMedia + `min-[641px]:` classes) is one compact no-wrap row with 44px icon-only Back/Close, truncated name and toggle, price moved below the stage; opens in Photo via photo click/Inspect/`?reveal=1` and Hologram only via toggle or direct `?mode=hologram` (`ProductPhotoPage` strips `mode` on click); Topbar Back/Close, Escape, browser Back close the layer and return focus to the Stage 1 photo; `Navbar.jsx` ResizeObserver exposes `--site-header-h` used for product `padding-top`/`scroll-margin-top`, `ScrollToTop` restored in `App.jsx`.
2. Phone stage/hotspots/controls: Stage 2 on ≤640px uses a ~52dvh (min 300px) stage with 5% padding so the WebP fills ~90% of stage width, pinch/wheel zoom kept; hotspots are 22px visual dots inside 44px hit targets, max 5 per view chosen by ascending hotspot `priority` (unprioritized last, original order) with centres closer than 28px to an already-shown dot hidden; below the stage is a horizontal tappable scroller of all hotspot labels for the view that selects/highlights them; hotspot detail opens as a bottom-sheet flex sibling (max 40dvh, tap X or drag down to close, auto-closes on view change) instead of the hidden right-panel card and never overlaps the view selector; "Device tilt" is an icon-only 44px stage-corner toggle, default off, with `aria-label` and "Tilt on"/"Tilt off"/"Tilt unavailable" toast; view tabs are ≥44px high; sheet/controls inherit the layer's safe-area bottom padding.
3. Stage 1 phone & sharing: `ProductPhotoPage` puts photo stage first then name/price/enquiry, Front/Angle/Top in one 3-column row, sticky bottom price + Send Enquiry bar ≤768px hidden while enquiry modal or reveal is open with matching page bottom padding; `AngleDetailsSection` cards fade/slide in once via IntersectionObserver (bypassed for reduced-motion/static) and stack active-first on phones with lazy photo thumbs; Share button uses Web Share API with product name + URL and clipboard fallback with "Link copied"/"Could not copy link" status; `useDocumentTitle` updates `document.title` and meta description per product; overflow audit applied (`min-w-0`, `break-words`, `overflow-x-hidden/clip`, no fixed-px grids; only chip/table scrollers scroll horizontally).
4. Loading & zoom: Stage 1 square stage and Stage 2 stage reserve layout with dark `.zipi-shimmer` until the active WebP decodes (`onLoad` + `decode()`, `onError` fallback), then preload remaining views on idle via `useIdlePreload`; zoom is 1x–3x with wheel and two-finger pinch, drag-to-pan while zoomed with mouse or touch, double-click/double-tap resets, and a visible "Reset view" button appears above 1.02x; zoom/pan still work in static reduced-motion/low-power mode (only tilt/blur/rotation disabled).
5. Specs card & polish: `shouldRequestSpecSheet` (≥4 spec fields still "To be confirmed") now renders one `RequestSpecSheetCard` ("Full specifications available on request" + "Request spec sheet" button into the existing enquiry flow with product preselected and topic `Specification request for <product name>`) in Stage 1, Stage 2 HUD specs, ShowcasePage specs/overview, QuickViewModal specs and ProductsPage catalog cards; products with real specs keep the existing grid/rows; hotspot ping, card hover glow, pressed states and global `:focus-visible` rings are in `index.css` and all animation/glow/press effects are disabled under `[data-static='true']` (low-power) and `prefers-reduced-motion`.
6. Logos (listing existing WebP only, none created/converted): `public/zipi-mark-transparent.webp` (256×256, used in `Logo.jsx` mark + `index.html` favicon), `public/zipi-logo-full.webp` (640×199, used in `Logo.jsx` full + `index.html` `og:image`), `public/zipi-logo.webp` (512×512, present but unused); no `zipi-crest.webp` exists; `Logo.jsx`/`layout/Footer.jsx` reference WebP with width/height and explicit `sizes`, footer logo uses `loading="lazy"`; limitation: `Hero.jsx:263` still references `/images/zipi-crest.png` (do-not-edit file, no WebP equivalent) and `useLogoPoints.js` still references `/images/zipi-logo-intro.jpg`; legacy PNGs kept in `public/images`.
7. Not done / limits: WhatsApp/social link previews still need SSR/prerendered title + og:image (client-side meta only — intentionally not implemented); live visual/interaction QA at 360/375px, real-device tilt/Web Share and screen-reader passes were not run because no browser/DevTools is available here (code + build verified only); only `frontend` + this `HANDOFF.md` touched; `ECC-reference`, `IntroVideo.jsx`, `useDeviceProfile.js` and `Hero.jsx` untouched; no packages added, no `.env` read, no servers started, no commits/pushes.
8. Verification: `npm run lint` → clean (`eslint .`, 0 errors, 0 warnings); `npm run build` → `vite v7.3.8` ✓ 2027 modules transformed, built in 6.39s (`ProductPhotoPage--ZVoxbSz.js` 23.99 kB, `RevealCinematic-BKqhLjqi.js` 48.06 kB, `ProductsPage-gFwh1-nu.js` 20.64 kB, `index-jmApbPJe.css` 153.00 kB); product/cart/quote/legacy `ShowcasePage` flows compile with spec-request card imports; no new dependencies.

Phase 6 note — calibration: in dev open `/product/compact-fpv?reveal=1&calibrate=1`; click the shared square image wrapper to get `x: 48.2  y: 61.0` (percent of wrapper), a crosshair, and clipboard `"48.2, 61.0"`; dots are non-interactive and all calibration code is stripped from production.
Phase 6 note — image alignment: Stage 1 and Stage 2 use `.zipi-photo-stage` + `.zipi-photo-frame` (`min(100cqw, 100cqh)`, 1:1) with `img { width:100%; height:auto; display:block }`; dots/HUD/zoom/pan share that wrapper.
Phase 6 note — people.js how-to: add a person by appending an object to `founders`, `team`, or `interns` arrays below; drop a square image into `frontend/public/images/people` (filename reference as `/images/people/<filename>`); no other code changes required. Each person: { id, name, role, bio, image, links } — bio: "" hides paragraph, image: null shows silhouette placeholder, links: [] hides icon icons.
Phase 6 note — hidden flag: `data-static='true'` attribute on the reveal root element disables HUD parallax, float, blur, filter, ripple and comet effects for low-power/saveData modes; also `prefers-reduced-motion` globally suppresses transition animations and dynamic effects.
Phase 6 note — calibrate-mode behavior: `?calibrate=1` (dev only) keeps dots/chips clickable; only clicking empty image area (not on a dot or chip) shows x/y readout and copies to clipboard; help text "Click empty image area to measure" appears when no calibration point set; `event.stopPropagation()` on dot clicks prevents false calibration triggers.
Phase 6 note — session hint: startup calls `GET /auth/me`/`POST /auth/refresh` only when `localStorage["zipi_session_hint"] === "1"`; login and email verification set `"1"`, logout and `/auth/me`/`/auth/refresh` 401s clear it; storage access is try/catch; React Router `v7_startTransition` + `v7_relativeSplatPath` enabled on `BrowserRouter` (6.30.6).Phase 7 � Bug fixes and robustness (2026-12-21): 1. ProductsPage category filter fallback to all for unknown categories; 2. ErrorBoundary getDerivedStateFromError takes no args; 3. package.json verify script added.
