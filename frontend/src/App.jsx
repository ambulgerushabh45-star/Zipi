import { Suspense, lazy, useState, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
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
import { getProduct } from '@/data/products';
import ErrorBoundary from '@/components/ErrorBoundary';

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
const AboutFoundersPage = lazy(() => import('@/pages/AboutPage'));
const AboutTeamPage = lazy(() => import('@/pages/AboutPage'));
const AboutInternsPage = lazy(() => import('@/pages/AboutPage'));
const ContactPage = lazy(() => import('@/pages/ContactPage'));
const AdminInquiriesPage = lazy(() => import('@/pages/AdminInquiriesPage'));
const VerifyEmailLink = lazy(() => import('@/pages/VerifyEmailLink'));
const ResetPasswordLink = lazy(() => import('@/pages/ResetPasswordLink'));

function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const [cartOpen, setCartOpen] = useState(false);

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

  // Only visible products (from getProduct) can open a product route. Hidden
  // or unknown ids are ignored so no hidden product can be reached from the UI.
  const openShowcase = (id) => {
    const product = getProduct(id);
    if (!product) return;
    navigate(`/product/${product.id}`);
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
            <ErrorBoundary>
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
                <Route path="/wishlist" element={<WishlistPage />} />
                <Route path="/about" element={<AboutPage section="company" />} />
                <Route path="/about/founders" element={<AboutPage section="founders" />} />
                <Route path="/about/team" element={<AboutPage section="team" />} />
                <Route path="/about/developers" element={<AboutPage section="developers" />} />
                <Route path="/about/interns" element={<AboutPage section="interns" />} />
                <Route path="/founders" element={<Navigate to="/about/founders" replace />} />
                <Route path="/team" element={<Navigate to="/about/team" replace />} />
                <Route path="/developers" element={<Navigate to="/about/developers" replace />} />
                <Route path="/interns" element={<Navigate to="/about/interns" replace />} />
                <Route path="/about/*" element={<Navigate to="/about" replace />} />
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
            </ErrorBoundary>
          </PageTransition>
        </Suspense>
      </LayoutGroup>

      <CompareTray />
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <Toaster />
    </AuthProvider>
  );
}

export default App;
