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

import HomePage from '@/pages/HomePage';
import DefencePage from '@/pages/DefencePage';
import AgriculturePage from '@/pages/AgriculturePage';
import ProductsPage from '@/pages/ProductsPage';
import ShowcasePage from '@/pages/ShowcasePage';
import ControllersPage from '@/pages/ControllersPage';
import CheckoutPage from '@/pages/CheckoutPage';
import WishlistPage from '@/pages/WishlistPage';
import AboutPage from '@/pages/AboutPage';
import ContactPage from '@/pages/ContactPage';
import AdminInquiriesPage from '@/pages/AdminInquiriesPage';
import VerifyEmailLink from '@/pages/VerifyEmailLink';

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
