import { Suspense, lazy, useState, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LayoutGroup } from 'framer-motion';
import Navbar from '@/components/layout/Navbar';
import ScrollToTop from '@/components/layout/ScrollToTop';
import CartDrawer from '@/components/cart/CartDrawer';
import Toaster from '@/components/feedback/Toaster';
import PageSkeleton from '@/components/common/PageSkeleton';
import CompareTray from '@/components/product/CompareTray';
import { GlowCursor, PageTransition } from '@/components/motion';
import IntroVideo from '@/components/IntroVideo';
import { AuthProvider } from '@/context/AuthContext';
import { AdminRoute } from '@/components/auth/ProtectedRoute';

// Eager: Home page (first paint critical)
import HomePage from '@/pages/HomePage';

// Lazy: All other pages for route-level code splitting
const DefencePage = lazy(() => import('@/pages/DefencePage'));
const AgriculturePage = lazy(() => import('@/pages/AgriculturePage'));
const ProductsPage = lazy(() => import('@/pages/ProductsPage'));
const ShowcasePage = lazy(() => import('@/pages/ShowcasePage'));
const ControllersPage = lazy(() => import('@/pages/ControllersPage'));
const CheckoutPage = lazy(() => import('@/pages/CheckoutPage'));
const WishlistPage = lazy(() => import('@/pages/WishlistPage'));
const AboutPage = lazy(() => import('@/pages/AboutPage'));
const ContactPage = lazy(() => import('@/pages/ContactPage'));
const AdminInquiriesPage = lazy(() => import('@/pages/AdminInquiriesPage'));
const VerifyEmailLink = lazy(() => import('@/pages/VerifyEmailLink'));
const ResetPasswordLink = lazy(() => import('@/pages/ResetPasswordLink'));

// Cinematic showcase (already lazy in App, but also imported statically in ShowcasePage - fix warning)
const CinematicShowcase = lazy(() => import('@/components/showcase/CinematicShowcase'));

function App() {
  const location = useLocation();
  const [cartOpen, setCartOpen] = useState(false);
  const [showcaseDroneId, setShowcaseDroneId] = useState(null);

  // The intro video plays on every page load unless reduced motion is enabled.
  const [introActive, setIntroActive] = useState(() => {
    return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  });

  // Global listener for replay intro button (from footer or CTA buttons on any page)
  useEffect(() => {
    const handleReplay = () => {
      if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        setIntroActive(true);
      }
    };
    window.addEventListener('zipi:replay-intro', handleReplay);
    return () => window.removeEventListener('zipi:replay-intro', handleReplay);
  }, []);

  const openShowcase = (id) => {
    setShowcaseDroneId(id);
  };
  const closeShowcase = () => {
    setShowcaseDroneId(null);
  };
  const replayIntro = () => {
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setIntroActive(true);
    }
  };

  return (
    <AuthProvider>
      {/* App-level intro video reveals the destination after playback or skip. */}
      {introActive && (
        <IntroVideo onComplete={() => setIntroActive(false)} />
      )}

      <GlowCursor />
      <ScrollToTop />
      <Navbar onOpenCart={() => setCartOpen(true)} introActive={introActive} />

      <LayoutGroup>
        <Suspense fallback={<PageSkeleton />}>
          <PageTransition routeKey={location.pathname}>
            <Routes>
              <Route path="/" element={introActive ? null : <HomePage onOpenShowcase={openShowcase} onReplayIntro={replayIntro} />} />
              <Route path="/defence" element={<DefencePage onOpenShowcase={openShowcase} />} />
              <Route path="/agriculture" element={<AgriculturePage onOpenShowcase={openShowcase} />} />
              <Route path="/products" element={<ProductsPage onOpenShowcase={openShowcase} />} />
              <Route path="/shop" element={<ProductsPage onOpenShowcase={openShowcase} />} />
              <Route path="/accessories" element={<ProductsPage onOpenShowcase={openShowcase} />} />
              <Route path="/controllers" element={<ControllersPage />} />
              <Route path="/product/:id" element={<ShowcasePage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/cart" element={<CheckoutPage />} />
              <Route path="/wishlist" element={<WishlistPage onOpenShowcase={openShowcase} />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/verify-email" element={<VerifyEmailLink />} />
              <Route path="/reset-password" element={<ResetPasswordLink />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route
                path="/admin/inquiries"
                element={
                  <AdminRoute>
                    <AdminInquiriesPage />
                  </AdminRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </PageTransition>
        </Suspense>
      </LayoutGroup>

      {/* Global Full-Screen Cinematic Showcase Modal */}
      {showcaseDroneId && (
        <div className="fixed inset-0 z-[100] bg-[#050b14]">
          <Suspense fallback={<PageSkeleton />}>
            <CinematicShowcase productId={showcaseDroneId} onClose={closeShowcase} />
          </Suspense>
        </div>
      )}

      <CompareTray />
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <Toaster />
    </AuthProvider>
  );
}

export default App;
