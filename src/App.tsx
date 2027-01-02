import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { Check } from 'lucide-react';
import type {
  BrandRecord,
  CartItem,
  CategoryRecord,
  ProductRecord,
  WebsiteSettings,
} from '../shared/types';
import {
  DEFAULT_BRANDS,
  DEFAULT_CATEGORIES,
  DEFAULT_SETTINGS,
} from './lib/catalogData';
import {
  ALL_DEFAULT_PRODUCTS,
  getProductsForTier,
} from './data/full400Catalog';
import { testConnection } from './lib/firebase';
import {
  fetchPublicBrands,
  fetchPublicCategories,
  fetchPublicSettings,
  fetchPublishedProducts,
} from './lib/firestoreService';
import { isAdminButtonVisibleOnThisDevice } from './lib/adminAccess';
import { trackEvent } from './lib/analytics';
import { loadRecentCustomerOrders } from './lib/orderTracker';
import { CinematicIntro } from './components/CinematicIntro';
import { ScrollProgressBar } from './components/ScrollProgressBar';
import { Navbar } from './components/Navbar';
import { HeroLandingView } from './components/HeroLandingView';
import { HomeView } from './components/HomeView';
import { ShopView } from './components/ShopView';
import { BrandsView } from './components/BrandsView';
import { BrandPageView } from './components/BrandPageView';
import {
  OWNER_STYLE_FAMILIES,
  findFamilyById,
} from './data/ownerStyleFamilies';
import { StyleFamilyView } from './components/StyleFamilyView';
import { ProductDetailView } from './components/ProductDetailView';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import { OrderVerificationView } from './components/OrderVerificationView';
import { AboutView, ContactView, PrivacyModal, SearchModal } from './components/InfoViews';
import { Footer } from './components/Footer';
import { AdminDashboard } from './components/AdminDashboard';
import { AppInstallPrompt, InstallAppButton } from './components/AppInstallPrompt';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useTheme } from './hooks/useTheme';
import { useVoiceGreetings } from './hooks/useVoiceGreetings';
import {
  hasCompletedWelcomeIntro,
  hasHeardVoiceGreeting,
  markWelcomeIntroCompleted,
} from './lib/voiceGreetings';

type ViewMode =
  | 'hero'
  | 'home'
  | 'shop'
  | 'brands'
  | 'brand'
  | 'about'
  | 'contact'
  | 'product'
  | 'style_family'
  | 'checkout'
  | 'track_order'
  | 'admin';

const CART_STORAGE_KEY = 'mvwc_shopping_bag_v1';
const INSTALL_PROMPT_KEY = 'lwh_install_prompt_shown_v1';

function loadSavedCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartItem[];
    return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function App() {
  const isInitialAdminPath = () => {
    const p = window.location.pathname.toLowerCase();
    const h = window.location.hash.toLowerCase();
    return p === '/admin' || p.startsWith('/admin/') || h === '#/admin';
  };

  const getInitialBrandSlug = () => {
    const m = window.location.pathname.match(/^\/brands\/([^/?#]+)/i);
    return m ? decodeURIComponent(m[1]).toLowerCase() : '';
  };

  const showAdminOnThisDevice = isAdminButtonVisibleOnThisDevice();

  const [view, setView] = useState<ViewMode>(() => {
    if (isInitialAdminPath()) {
      if (showAdminOnThisDevice) return 'admin';
      try {
        window.history.replaceState({}, '', '/');
      } catch {
        // ignore
      }
      return 'hero';
    }
    if (getInitialBrandSlug()) return 'brand';
    return 'hero';
  });
  const [selectedBrandSlug, setSelectedBrandSlug] = useState<string>(getInitialBrandSlug);
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (showAdminOnThisDevice && isInitialAdminPath()) return false;
    if (getInitialBrandSlug()) return false;
    return !hasHeardVoiceGreeting('welcome') && !hasCompletedWelcomeIntro();
  });

  const [settings, setSettings] = useState<WebsiteSettings>(DEFAULT_SETTINGS);
  const [brands, setBrands] = useState<BrandRecord[]>(DEFAULT_BRANDS);
  const [categories, setCategories] = useState<CategoryRecord[]>(DEFAULT_CATEGORIES);
  const [products, setProducts] = useState<ProductRecord[]>(ALL_DEFAULT_PRODUCTS);

  const pwa = usePWAInstall();
  const { theme, toggleTheme } = useTheme();
  const voiceGreetings = useVoiceGreetings();
  const [showInstallPopup, setShowInstallPopup] = useState(false);

  const [shopBrandId, setShopBrandId] = useState('');
  const [shopCategoryId, setShopCategoryId] = useState('');
  const [shopSearch, setShopSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<ProductRecord | null>(null);
  const [selectedFamilyId, setSelectedFamilyId] = useState<string>('');
  const [trackedOrderRef, setTrackedOrderRef] = useState<string>('');
  const [myOrdersCount, setMyOrdersCount] = useState<number>(() => loadRecentCustomerOrders().length);

  const syncMyOrdersCount = useCallback(() => {
    setMyOrdersCount(loadRecentCustomerOrders().length);
  }, []);

  const curatedProducts = useMemo(
    () => getProductsForTier(products, 'affordable'),
    [products],
  );

  const [cart, setCart] = useState<CartItem[]>(loadSavedCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadPublicData = useCallback(async () => {
    const [s, b, c, p] = await Promise.all([
      fetchPublicSettings(),
      fetchPublicBrands(),
      fetchPublicCategories(),
      fetchPublishedProducts(),
    ]);
    setSettings(s);
    setBrands(b);
    setCategories(c);
    setProducts(p);
  }, []);

  useEffect(() => {
    void testConnection();
    void loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota
    }
  }, [cart]);

  useEffect(() => {
    syncMyOrdersCount();
    if (view !== 'admin') {
      trackEvent({ eventType: 'page_view', pagePath: `/${view === 'home' ? '' : view}` });
    }
  }, [view, syncMyOrdersCount]);

  useEffect(() => {
    const onPopState = () => {
      if (isInitialAdminPath()) {
        if (showAdminOnThisDevice) {
          setView('admin');
        } else {
          try {
            window.history.replaceState({}, '', '/');
          } catch {
            // ignore
          }
          setView('hero');
        }
        return;
      }
      const slug = getInitialBrandSlug();
      if (slug) {
        setSelectedBrandSlug(slug);
        setView('brand');
        return;
      }
      if (view === 'admin' || view === 'brand') setView('home');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [view, showAdminOnThisDevice]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  };

  const handleIntroComplete = useCallback(() => {
    markWelcomeIntroCompleted();
    setShowIntro(false);
    if (!pwa.isInstalled) {
      let alreadyShown = false;
      try {
        alreadyShown = sessionStorage.getItem(INSTALL_PROMPT_KEY) === '1';
        sessionStorage.setItem(INSTALL_PROMPT_KEY, '1');
      } catch {
        // ignore
      }
      if (!alreadyShown) {
        window.setTimeout(() => {
          setShowInstallPopup(true);
        }, 450);
      }
    }
  }, [pwa.isInstalled]);

  const navigate = (
    next: 'home' | 'shop' | 'brands' | 'about' | 'contact' | 'track_order' | 'admin',
    sectionId?: string,
  ) => {
    if (next === 'admin') {
      if (!showAdminOnThisDevice) return;
      window.history.pushState({}, '', '/admin');
      setView('admin');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (window.location.pathname === '/admin' || window.location.pathname.startsWith('/brands/')) {
      window.history.pushState({}, '', '/');
    }

    setView(next);
    if (sectionId) {
      let attempts = 0;
      const scrollToSection = () => {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        } else if (attempts < 12) {
          attempts += 1;
          window.setTimeout(scrollToSection, 80);
        }
      };
      window.setTimeout(scrollToSection, 120);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenBrandPage = (brand: BrandRecord) => {
    setSelectedBrandSlug(brand.slug);
    window.history.pushState({}, '', `/brands/${encodeURIComponent(brand.slug)}`);
    setView('brand');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    trackEvent({ eventType: 'page_view', pagePath: `/brands/${brand.slug}` });
  };

  const handleExploreShop = (opts?: { categoryId?: string; brandId?: string; search?: string }) => {
    setShopCategoryId(opts?.categoryId || '');
    setShopBrandId(opts?.brandId || '');
    setShopSearch(opts?.search || '');
    navigate('shop');
  };

  const handleOpenStyleFamily = (familyId: string) => {
    setSelectedFamilyId(familyId);
    setView('style_family');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    trackEvent({
      eventType: 'page_view',
      pagePath: `/style/${familyId}`,
    });
  };

  const handleViewProduct = (product: ProductRecord) => {
    setSelectedProduct(product);
    setView('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    trackEvent({
      eventType: 'product_view',
      pagePath: `/product/${product.id}`,
      productId: product.id,
      productName: product.name,
    });
  };

  const handleAddToCart = (product: ProductRecord, color?: string, quantity = 1) => {
    const chosenColor = color || product.availableColors?.[0] || 'Standard';
    const maxStock =
      product.availability === 'by_request'
        ? Math.max(5, product.stockQuantity || 5)
        : Math.max(1, product.stockQuantity || 1);

    setCart((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === product.id && i.color === chosenColor,
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = {
          ...copy[idx],
          quantity: Math.min(maxStock, copy[idx].quantity + quantity),
        };
        return copy;
      }
      return [
        ...prev.slice(0, 19),
        {
          productId: product.id,
          brandName: product.brandName,
          name: product.name,
          referenceNumber: product.referenceNumber,
          color: chosenColor,
          unitPrice: product.price,
          currency: 'NGN',
          quantity: Math.min(maxStock, quantity),
          imageUrl: product.images[0]?.url || '',
          maxStock,
          tier: product.priceTier === 'affordable' ? 'affordable' : 'luxury',
        },
      ];
    });

    trackEvent({
      eventType: 'add_to_cart',
      pagePath: `/product/${product.id}`,
      productId: product.id,
      productName: product.name,
    });
    showToast(`${product.name} added to your bag`);
  };

  const handleUpdateCartQuantity = (productId: string, color: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((i) => !(i.productId === productId && i.color === color)));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId && i.color === color
          ? { ...i, quantity: Math.max(1, Math.min(20, quantity)) }
          : i,
      ),
    );
  };

  const handleRemoveCartItem = (productId: string, color: string) => {
    setCart((prev) => prev.filter((i) => !(i.productId === productId && i.color === color)));
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  if (view === 'admin' && showAdminOnThisDevice) {
    return (
      <MotionConfig reducedMotion="user">
        <AdminDashboard
          settings={settings}
          onExit={() => navigate('home')}
          onPublicDataChanged={loadPublicData}
          onSettingsUpdated={(next) => setSettings(next)}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#070709] text-[#F5F3EE] flex flex-col">
        {view !== 'hero' && <ScrollProgressBar />}

        {showIntro && (
          <CinematicIntro
            enabled={settings.introAnimationEnabled}
            onComplete={handleIntroComplete}
            onWelcome={voiceGreetings.speakWelcome}
            onEnter={voiceGreetings.dismissWelcome}
            voiceEnabled={voiceGreetings.enabled}
            voiceSupported={voiceGreetings.supported}
            voiceSpeaking={voiceGreetings.speaking}
            welcomeFinished={voiceGreetings.welcomeFinished}
            welcomeAutoplayBlocked={voiceGreetings.welcomeAutoplayBlocked}
            onToggleVoice={voiceGreetings.toggle}
            onEnableWelcomeVoice={voiceGreetings.enableWelcomeVoice}
          />
        )}

        <Navbar
          activeView={view}
          onNavigate={navigate}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenCart={() => setCartOpen(true)}
          cartCount={cartCount}
          myOrdersCount={myOrdersCount}
          shortName={settings.shortName}
          theme={theme}
          onToggleTheme={toggleTheme}
          voiceEnabled={voiceGreetings.enabled}
          voiceSupported={voiceGreetings.supported}
          voiceSpeaking={voiceGreetings.speaking}
          voiceReplayAvailable={voiceGreetings.replayAvailable}
          onToggleVoice={voiceGreetings.toggle}
          onReplayVoice={voiceGreetings.replayLast}
          installAction={
            <InstallAppButton
              pwa={pwa}
              variant="navbar"
              onOpenInstructions={() => setShowInstallPopup(true)}
            />
          }
        />

        <main className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={
                view === 'brand'
                  ? `brand-${selectedBrandSlug}`
                  : view === 'product'
                    ? `product-${selectedProduct?.id || ''}`
                    : view === 'style_family'
                      ? `family-${selectedFamilyId}`
                      : view
              }
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            >
          {view === 'hero' && (
            <HeroLandingView
              settings={settings}
              onEnterStore={() => {
                voiceGreetings.speakShop();
                navigate('shop');
              }}
              onEnterLiveStore={() => navigate('home', 'ready-stock')}
            />
          )}

          {view === 'home' && (
            <HomeView
              settings={settings}
              products={curatedProducts}
              brands={brands}
              categories={categories}
              onExploreShop={handleExploreShop}
              onSelectBrand={handleOpenBrandPage}
              onViewBrands={() => navigate('brands')}
              onViewProduct={handleViewProduct}
              onOpenStyleFamily={handleOpenStyleFamily}
              onAddToCart={(p) => handleAddToCart(p)}
            />
          )}

          {view === 'shop' && (
            <ShopView
              products={curatedProducts}
              brands={brands}
              categories={categories}
              initialBrandId={shopBrandId}
              initialCategoryId={shopCategoryId}
              initialSearch={shopSearch}
              onSearchTracked={(q) =>
                trackEvent({ eventType: 'search', pagePath: '/shop', searchQuery: q })
              }
              onViewProduct={handleViewProduct}
              onAddToCart={(p) => handleAddToCart(p)}
            />
          )}

          {view === 'brands' && (
            <BrandsView
              brands={brands}
              products={curatedProducts}
              onSelectBrand={handleOpenBrandPage}
            />
          )}

          {view === 'brand' && (() => {
            const activeBrand =
              brands.find((b) => b.slug.toLowerCase() === selectedBrandSlug.toLowerCase()) ||
              brands.find((b) => b.id.toLowerCase() === selectedBrandSlug.toLowerCase());
            if (!activeBrand) {
              return (
                <BrandsView
                  brands={brands}
                  products={curatedProducts}
                  onSelectBrand={handleOpenBrandPage}
                />
              );
            }
            return (
              <BrandPageView
                brand={activeBrand}
                products={curatedProducts}
                onBackToBrands={() => navigate('brands')}
                onExploreAllWatches={() => handleExploreShop()}
                onViewProduct={handleViewProduct}
                onAddToCart={(p) => handleAddToCart(p)}
              />
            );
          })()}

          {view === 'style_family' && (() => {
            const activeFamily = findFamilyById(selectedFamilyId) || OWNER_STYLE_FAMILIES[0];
            const otherFamilies = OWNER_STYLE_FAMILIES.filter(
              (f) => f.id !== activeFamily.id && (f.productIds.length > 1 || f.videoIds.length > 0),
            ).slice(0, 4);
            return (
              <StyleFamilyView
                family={activeFamily}
                allProducts={curatedProducts}
                onBack={() => navigate('home', 'ready-stock')}
                onViewProduct={handleViewProduct}
                onAddToCart={(p) => handleAddToCart(p)}
                onOpenOtherFamily={handleOpenStyleFamily}
                otherFamilies={otherFamilies}
              />
            );
          })()}

          {view === 'product' && selectedProduct && (
            <ProductDetailView
              product={selectedProduct}
              relatedProducts={curatedProducts.filter((p) => p.id !== selectedProduct.id)}
              onBack={() => navigate('shop')}
              onAddToCart={handleAddToCart}
              onBuyNow={(p, color, qty) => {
                handleAddToCart(p, color, qty);
                setView('checkout');
                window.scrollTo({ top: 0, behavior: 'smooth' });
                trackEvent({ eventType: 'checkout_start', pagePath: '/checkout' });
              }}
              onViewProduct={handleViewProduct}
            />
          )}

          {view === 'checkout' && (
            <CheckoutView
              items={cart}
              settings={settings}
              onBack={() => navigate('shop')}
              onOrderSuccess={(ref) => {
                setCart([]);
                setTrackedOrderRef(ref);
                syncMyOrdersCount();
                trackEvent({
                  eventType: 'order_submitted',
                  pagePath: '/checkout',
                  productName: ref,
                });
              }}
              onTrackOrder={(ref) => {
                setTrackedOrderRef(ref);
                syncMyOrdersCount();
                navigate('track_order');
              }}
            />
          )}

          {view === 'track_order' && (
            <OrderVerificationView
              settings={settings}
              initialOrderRef={trackedOrderRef}
              onBack={() => navigate('home')}
              onBrowseWatches={() => navigate('shop')}
              onSavedOrdersChanged={syncMyOrdersCount}
            />
          )}

          {view === 'about' && <AboutView settings={settings} />}
          {view === 'contact' && <ContactView settings={settings} />}
            </motion.div>
          </AnimatePresence>
        </main>

        {view !== 'hero' && (
          <Footer
            settings={settings}
            onNavigate={navigate}
            onOpenPrivacy={() => setPrivacyOpen(true)}
            showAdminButton={showAdminOnThisDevice}
            installAction={
              <InstallAppButton
                pwa={pwa}
                variant="footer"
                onOpenInstructions={() => setShowInstallPopup(true)}
              />
            }
          />
        )}

        <CartDrawer
          open={cartOpen}
          items={cart}
          onClose={() => setCartOpen(false)}
          onUpdateQuantity={handleUpdateCartQuantity}
          onRemoveItem={handleRemoveCartItem}
          onProceedToCheckout={() => {
            setCartOpen(false);
            setView('checkout');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            trackEvent({ eventType: 'checkout_start', pagePath: '/checkout' });
          }}
        />

        <SearchModal
          open={searchOpen}
          products={curatedProducts}
          onClose={() => setSearchOpen(false)}
          onSelectProduct={handleViewProduct}
          onSearchAll={(q) => handleExploreShop({ search: q })}
        />

        <PrivacyModal
          open={privacyOpen}
          notice={settings.privacyNotice}
          onClose={() => setPrivacyOpen(false)}
        />

        <AppInstallPrompt
          open={showInstallPopup}
          pwa={pwa}
          onClose={() => setShowInstallPopup(false)}
        />

        {/* Subtle Add-to-Bag Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 18 }}
              transition={{ duration: 0.2 }}
              className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[95] px-5 py-3 bg-[#12141A] border border-[#D4AF37]/45 text-xs tracking-[0.06em] text-[#F5F3EE] flex items-center gap-2 shadow-xl"
            >
              <Check className="w-4 h-4 text-[#D4AF37]" />
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

export default App;
