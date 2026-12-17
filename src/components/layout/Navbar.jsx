import { AnimatePresence, motion, useReducedMotion, useScroll } from 'framer-motion';
import { Heart, Menu, Search, ShoppingBag, User, LogOut, ChevronDown, Shield } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useShop } from '@/hooks/useShop';
import { useMegaMenu } from '@/hooks/useMegaMenu';
import { NAV_ITEMS } from '@/data/navigation';
import { ScrollProgress } from '@/components/motion';
import DesktopNav from './DesktopNav';
import Logo from './Logo';
import MegaMenuPanel from './MegaMenuPanel';
import MobileMenu from './MobileMenu';
import SearchOverlay from './SearchOverlay';
import AuthModal from '../auth/AuthModal';
import { useAuth } from '@/context/AuthContext';

export default function Navbar({ onOpenCart, introActive = false }) {
  const { cartCount, wishlist } = useShop();
  const { user, logout } = useAuth();
  const { pathname, search, hash } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [utcTime, setUtcTime] = useState('');
  const { activeId, open, close, clearTimer } = useMegaMenu();
  const shouldReduceMotion = useReducedMotion();
  const { scrollY } = useScroll();

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setUtcTime(now.toISOString().slice(11, 19) + ' UTC');
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  const headerRef = useRef(null);
  const panelRef = useRef(null);
  const triggerRefs = useRef({});
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;

  useEffect(() => {
    return scrollY.on('change', (latest) => {
      setScrolled((current) => (current ? latest > 40 : latest > 64));
    });
  }, [scrollY]);

  useEffect(() => {
    if (!activeId) return undefined;

    const openedAtScrollY = window.scrollY;
    return scrollY.on('change', (latest) => {
      if (Math.abs(latest - openedAtScrollY) > 20) {
        close(true);
      }
    });
  }, [activeId, close, scrollY]);

  const registerTriggerRef = useCallback((id, el) => {
    triggerRefs.current[id] = el;
  }, []);

  const closeWithFocus = useCallback(() => {
    const prevId = activeIdRef.current;
    close();
    if (prevId) {
      window.requestAnimationFrame(() => {
        triggerRefs.current[prevId]?.focus();
      });
    }
  }, [close]);

  const activeItem = NAV_ITEMS.find((item) => item.id === activeId);
  const activeMenu = activeItem?.menu;

  useEffect(() => {
    setMenuOpen(false);
    close(true);
  }, [pathname, search, hash, close]);

  useEffect(() => {
    if (!activeId) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeWithFocus();
      }
    };

    const handlePointerDown = (e) => {
      const target = e.target;
      const inHeader = headerRef.current?.contains(target);
      const inPanel = panelRef.current?.contains(target);
      if (!inHeader && !inPanel) {
        close();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [activeId, close, closeWithFocus]);

  const iconBtn =
    'relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#AAB7C6] transition-all duration-200 hover:bg-[#162438] hover:text-[#00C8E8] active:scale-95 outline-none focus-visible:ring-2 focus-visible:ring-[#00C8E8]';

  const topOffsetClass = scrolled ? 'top-[67px]' : 'top-[123px]';
  const megaMenuHeight = scrolled ? 67 : 123;
  const megaMenuMaxHeight = 'calc(100dvh - ' + megaMenuHeight + 'px)';

  return (
    <>
      <header
        ref={headerRef}
        className={`fixed inset-x-0 top-0 z-50 border-b border-[#AAB7C6]/20 bg-[#080F1B]/95 pt-[env(safe-area-inset-top)] text-[#F5F8FC] shadow-[0_12px_32px_rgba(0,0,0,0.4)] backdrop-blur-md transition-colors duration-300 ${
          activeId ? 'bg-[#080F1B]/98 shadow-[0_16px_45px_rgba(0,0,0,0.6)]' : ''
        }`}
      >
        {/* Top Tactical Mission Status Bar (smoothly collapses when scrolled) */}
        <div
          aria-hidden={scrolled}
          className={`hidden overflow-hidden pointer-events-none transition-[height,opacity] duration-300 sm:block ${
            scrolled
              ? 'h-0 opacity-0 border-b-0'
              : 'h-10 opacity-100 border-b border-white/5 bg-[#080F1B]/95'
          }`}
        >
          <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4 text-[10px] font-mono text-[#AAB7C6]">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5 font-bold text-[#00C8E8]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#00C8E8] animate-pulse shadow-[0_0_8px_#00C8E8]" />
                  <span>FLEET TELEMETRY // ACTIVE</span>
                </span>
                <span className="text-white/20">|</span>
                <span className="text-slate-300">NON-WEAPONIZED ISR DEFENCE &amp; PRECISION AGRI</span>
              </div>
              <div className="flex items-center gap-4 text-slate-300">
                <span className="flex items-center gap-1.5">
                  <span className="text-[#00C8E8] font-bold">C2 LINK:</span>
                  <span>AES-256 ENCRYPTED</span>
                </span>
                <span className="text-white/20">|</span>
                <span className="font-bold text-[#00C8E8]">{utcTime || '12:00:00 UTC'}</span>
              </div>
          </div>
        </div>

        <div
          className={`mx-auto flex max-w-[1440px] items-center gap-3 sm:gap-5 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))] transition-[height] duration-200 ${
            scrolled ? 'h-16' : 'h-20'
          }`}
        >
          <Logo tone="light" hideForIntro={introActive} />

          <DesktopNav
            items={NAV_ITEMS}
            activeId={activeId}
            onOpen={open}
            onClose={close}
            registerTriggerRef={registerTriggerRef}
          />

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                close();
                setSearchOpen(true);
              }}
              className={iconBtn}
              aria-label="Search drones and equipment"
            >
              <Search className="h-5 w-5" />
            </button>

            {user ? (
            {user ? (
              // User is logged in - show avatar with dropdown
              <div className="relative hidden min-[1440px]:inline-flex">
                <button
                  type="button"
                  onClick={() => setAccountOpen(!accountOpen)}
                  className="relative min-h-[44px] items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-[#F5F8FC] transition-all duration-200 hover:border-[#00C8E8] hover:bg-[#162438] hover:text-[#00C8E8] active:scale-95 outline-none focus-visible:ring-2 focus-visible:ring-[#00C8E8]"
                  aria-label="Account menu"
                  aria-expanded={accountOpen}
                  aria-haspopup="true"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/40">
                    <span className="text-xs font-bold font-mono">
                      {user.name?.charAt(0).toUpperCase() || 'U'}
                    </span>
                  </div>
                  <ChevronDown className="h-4 w-4 text-zinc-400 transition-transform duration-200" style={{ transform: accountOpen ? 'rotate(180deg)' : 'rotate(0)' }} />
                </button>

                {/* Account Dropdown */}
                <AnimatePresence>
                  {accountOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-white/10 bg-neutral-900 p-2 shadow-2xl z-50"
                    >
                      <div className="px-3 py-2 border-b border-white/10">
                        <p className="text-xs font-medium text-white truncate">{user.name}</p>
                        <p className="text-[10px] text-zinc-400 truncate">{user.email}</p>
                        <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/20 text-cyan-400 text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 mt-1">
                          {user.role === 'admin' ? 'ADMIN' : 'OPERATOR'}
                        </span>
                      </div>
                      <button
                        onClick={() => logout().then(() => setAccountOpen(false))}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-red-400 hover:bg-white/5 rounded-xl transition-colors"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                      <button
                        onClick={() => setAccountOpen(false)}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-zinc-400 hover:bg-white/5 hover:text-white rounded-xl transition-colors"
                      >
                        <Shield className="h-4 w-4" />
                        Account Settings
                      </button>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            ) : (
              // User is not logged in - show sign in button
              <button
                type="button"
                onClick={() => {
                  close();
                  setAccountOpen(true);
                }}
                className="relative hidden min-h-[44px] items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-[#F5F8FC] transition-all duration-200 hover:border-[#00C8E8] hover:bg-[#162438] hover:text-[#00C8E8] active:scale-95 outline-none focus-visible:ring-2 focus-visible:ring-[#00C8E8] min-[1440px]:inline-flex"
                aria-label="Sign In or Account"
              >
                <User className="h-4 w-4" />
                <span className="hidden xl:inline">Account</span>
              </button>
            )}

            <Link
              to="/wishlist"
              onClick={close}
              className={`${iconBtn} hidden min-[1440px]:flex`}
              aria-label={`Wishlist, ${wishlist.length} items`}
            >
              <Heart className="h-5 w-5" />
              {wishlist.length > 0 && (
                <CountBadge
                  value={wishlist.length}
                  tone="highlight"
                  shouldReduceMotion={shouldReduceMotion}
                />
              )}
            </Link>

            <button
              type="button"
              onClick={() => {
                close();
                onOpenCart?.();
              }}
              className="relative inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#00C8E8]/40 bg-[#162438] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#00C8E8] shadow-[0_0_18px_rgba(0,200,232,0.2)] transition-all duration-200 hover:border-[#00C8E8] hover:bg-[#00C8E8] hover:text-[#080F1B] hover:shadow-[0_0_24px_rgba(0,200,232,0.5)] active:translate-y-[1px] active:scale-95 outline-none focus-visible:ring-2 focus-visible:ring-[#00C8E8]"
              aria-label={`Cart, ${cartCount} items`}
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden xl:inline">Cart</span>
              {cartCount > 0 && (
                <CountBadge
                  value={cartCount}
                  tone="cyan"
                  shouldReduceMotion={shouldReduceMotion}
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                close();
                setMenuOpen(true);
              }}
              className={`${iconBtn} xl:hidden`}
              aria-label="Open navigation menu"
            >
              <Menu className="h-6 w-6" />
            </button>
          </div>
        </div>

        <ScrollProgress />
      </header>

      {/* Dim backdrop & opaque mega-menu panel outside header stacking context */}
      <AnimatePresence>
        {activeItem && activeMenu && (
          <div key="mega-menu-layer">
            <motion.div
              aria-hidden="true"
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.14 }}
              onClick={close}
              className={`fixed inset-0 ${topOffsetClass} z-[54] bg-black/50`}
            />
            <MegaMenuPanel
              ref={panelRef}
              id={activeItem.id}
              menu={activeMenu}
              topClass={topOffsetClass}
              maxHeight={megaMenuMaxHeight}
              onNavigate={() => close(true)}
              onEscape={closeWithFocus}
              onMouseEnter={clearTimer}
              onMouseLeave={() => close(false)}
            />
          </div>
        )}
      </AnimatePresence>

      <MobileMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onOpenCart={onOpenCart}
        onOpenAccount={() => setAccountOpen(true)}
      />
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
      <AccountModal open={accountOpen} onClose={() => setAccountOpen(false)} />
    </>
  );
}

function CountBadge({ value, tone = 'cyan', shouldReduceMotion = false }) {
  const bgClass =
    tone === 'cyan'
      ? 'bg-cyan-400 text-[#031018] shadow-[0_0_12px_rgba(34,211,238,0.75)]'
      : 'bg-[#fbbf24] text-[#031018] shadow-[0_0_12px_rgba(251,191,36,0.75)]';

  return (
    <motion.span
      key={value}
      initial={shouldReduceMotion ? false : { scale: 0.6 }}
      animate={{ scale: 1 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.15 }}
      className={`absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-black ${bgClass}`}
    >
      {value}
    </motion.span>
  );
}

