import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowLeft,
  BarChart3,
  Clock,
  CreditCard,
  Database,
  FileCheck2,
  LayoutDashboard,
  Loader2,
  LogOut,
  Package,
  RefreshCw,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Tag,
  TrendingUp,
} from 'lucide-react';
import type {
  AnalyticsEventRecord,
  BrandRecord,
  CategoryRecord,
  FinanceEntryRecord,
  OrderRecord,
  PaymentSubmissionRecord,
  ProductRecord,
  VisitorDeviceRecord,
  WebsiteSettings,
} from '../../shared/types';
import { isAdminButtonVisibleOnThisDevice } from '../lib/adminAccess';
import {
  auth,
  AUTHORISED_ADMIN_EMAIL,
  parseReadableFirestoreError,
} from '../lib/firebase';
import {
  adminFetchAllBrands,
  adminFetchAllCategories,
  adminFetchAllProducts,
  adminSeedCatalogueDefaults,
  ensureAdminRecord,
  subscribeAdminAnalyticsEvents,
  subscribeAdminFinanceEntries,
  subscribeAdminOrders,
  subscribeAdminPaymentSubmissions,
  subscribeAdminVisitorDevices,
} from '../lib/firestoreService';
import {
  formatLiveClockLagos,
  formatMoney,
  formatNaira,
  formatRelativeTime,
  formatTimestamp,
  orderStatusLabel,
  orderStatusTone,
  timestampToMs,
} from '../lib/format';
import { MVWC_MEDIA } from '../lib/catalogData';
import { AdminOrdersTab } from './admin/AdminOrdersTab';
import { AdminPaymentsTab } from './admin/AdminPaymentsTab';
import { AdminReceiptsTab } from './admin/AdminReceiptsTab';
import { AdminRevenueTab } from './admin/AdminRevenueTab';
import { AdminPricesTab } from './admin/AdminPricesTab';
import { AdminProductsTab } from './admin/AdminProductsTab';
import { AdminAnalyticsTab } from './admin/AdminAnalyticsTab';
import { AdminSettingsTab } from './admin/AdminSettingsTab';

interface AdminDashboardProps {
  settings: WebsiteSettings;
  onExit: () => void;
  onPublicDataChanged: () => Promise<void>;
  onSettingsUpdated: (next: WebsiteSettings) => void;
}

type AdminTab = 'overview' | 'receipts' | 'revenue' | 'orders' | 'payments' | 'products' | 'prices' | 'analytics' | 'settings';

function getEmailSignInErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
      ? error.code
      : '';

  if (code === 'auth/operation-not-allowed') {
    return 'Email/password sign-in is not enabled for this Firebase project. The project owner must enable it in Authentication settings.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'The email or password is incorrect, or the admin account has not been created in Firebase Authentication.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many sign-in attempts. Wait a while, then try again.';
  }
  if (code === 'auth/user-disabled') {
    return 'This administrator account has been disabled. Restore the account in Firebase Authentication.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Unable to reach Firebase Authentication. Check your connection and try again.';
  }
  if (error instanceof TypeError) {
    return 'Unable to reach Firebase Authentication. Check your connection and try again.';
  }
  return parseReadableFirestoreError(error);
}

export function AdminDashboard({
  settings,
  onExit,
  onPublicDataChanged,
  onSettingsUpdated,
}: AdminDashboardProps) {
  const isOwnerSystem = isAdminButtonVisibleOnThisDevice();

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthorised, setIsAuthorised] = useState(false);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState('');
  const [dataError, setDataError] = useState('');

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [paymentSubmissions, setPaymentSubmissions] = useState<PaymentSubmissionRecord[]>([]);
  const [financeEntries, setFinanceEntries] = useState<FinanceEntryRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [brands, setBrands] = useState<BrandRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [events, setEvents] = useState<AnalyticsEventRecord[]>([]);
  const [visitorDevices, setVisitorDevices] = useState<VisitorDeviceRecord[]>([]);

  // Defense-in-depth: never render admin dashboard on non-owner systems
  useEffect(() => {
    if (!isOwnerSystem) {
      onExit();
    }
  }, [isOwnerSystem, onExit]);

  // Live accurate clock ticking every second (WAT / Africa/Lagos)
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!isOwnerSystem) return;
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      const authorised = Boolean(
        u?.email?.trim().toLowerCase() === AUTHORISED_ADMIN_EMAIL.toLowerCase(),
      );
      setIsAuthorised(authorised);
      if (u && !authorised) {
        setAuthError('Only the authorised administrator email can access this portal.');
        void signOut(auth);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [isOwnerSystem]);

  const loadCatalogData = useCallback(async () => {
    if (!isAuthorised) return;
    setLoadingData(true);
    setDataError('');
    try {
      await ensureAdminRecord();
      const [prods, brds, cats] = await Promise.all([
        adminFetchAllProducts(),
        adminFetchAllBrands(),
        adminFetchAllCategories(),
      ]);
      setProducts(prods);
      setBrands(brds);
      setCategories(cats);
    } catch (err) {
      setDataError(parseReadableFirestoreError(err));
    } finally {
      setLoadingData(false);
    }
  }, [isAuthorised]);

  // Load catalog on sign-in
  useEffect(() => {
    if (authReady && isAuthorised) {
      void loadCatalogData();
    }
  }, [authReady, isAuthorised, loadCatalogData]);

  // Real-time live listeners for orders, payments, cash flow, events & unique visitor devices
  useEffect(() => {
    if (!authReady || !isAuthorised) return;

    let cancelled = false;
    const unsubs: Array<() => void> = [];

    const onListenerErr = (err: unknown) => {
      if (!cancelled) {
        setDataError(parseReadableFirestoreError(err));
      }
    };

    void ensureAdminRecord()
      .then(() => {
        if (cancelled) return;
        unsubs.push(
          subscribeAdminOrders((rows) => {
            setOrders(rows);
          }, onListenerErr),
        );
        unsubs.push(
          subscribeAdminPaymentSubmissions((rows) => {
            setPaymentSubmissions(rows);
          }, onListenerErr),
        );
        unsubs.push(
          subscribeAdminFinanceEntries((rows) => {
            setFinanceEntries(rows);
          }, onListenerErr),
        );
        unsubs.push(
          subscribeAdminAnalyticsEvents((rows) => {
            setEvents(rows);
          }, onListenerErr),
        );
        unsubs.push(
          subscribeAdminVisitorDevices((rows) => {
            setVisitorDevices(rows);
          }, onListenerErr),
        );
      })
      .catch(onListenerErr);

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [authReady, isAuthorised]);

  const handleEmailLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSigningIn(true);
    setAuthError('');
    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        AUTHORISED_ADMIN_EMAIL,
        adminPassword,
      );
      if (
        credential.user.email?.trim().toLowerCase() !== AUTHORISED_ADMIN_EMAIL.toLowerCase()
      ) {
        await signOut(auth);
        setAuthError('The administrator account must use the authorised email.');
        return;
      }
      setAdminPassword('');
    } catch (err) {
      setAuthError(getEmailSignInErrorMessage(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handlePasswordReset = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await sendPasswordResetEmail(auth, AUTHORISED_ADMIN_EMAIL);
      setAuthError('Password reset instructions were sent to the authorised administrator email.');
    } catch (err) {
      setAuthError(getEmailSignInErrorMessage(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    setSeedMessage('');
    try {
      const res = await adminSeedCatalogueDefaults();
      setSeedMessage(
        `Initialized ${res.seededBrands} brands, ${res.seededCategories} collections, and ${res.seededPreviews} studio showcase previews.`,
      );
      await loadCatalogData();
      await onPublicDataChanged();
    } catch (err) {
      setDataError(parseReadableFirestoreError(err));
    } finally {
      setSeeding(false);
    }
  };

  if (!isOwnerSystem) {
    return null;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#070709] flex items-center justify-center text-[#ABA8A0]">
        <Loader2 className="w-6 h-6 animate-spin text-[#D4AF37]" />
      </div>
    );
  }

  // Separate Private Login Screen
  if (!user || !isAuthorised) {
    return (
      <div className="min-h-screen bg-[#060608] text-[#F5F3EE] flex items-center justify-center px-5">
        <div className="max-w-md w-full border border-[#D4AF37]/25 bg-[#0C0D11] p-8 sm:p-10 text-center">
          <img
            src={MVWC_MEDIA.appIcon}
            alt="Luxury Watch House"
            className="w-14 h-14 mx-auto rounded-[8px] object-cover border border-[#D4AF37]/35 mb-5"
          />
          <p className="text-[11px] tracking-[0.22em] text-[#D4AF37] uppercase">
            Authorised Access Only
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium">LWH Owner Portal</h1>
          <p className="mt-3 text-xs text-[#ABA8A0] leading-relaxed">
            Private administration workspace for Mr. Victory to manage watch inventory, customer
            orders, analytics, and boutique content.
          </p>
          <p className="mt-3 text-xs text-[#ABA8A0]">
            Sign in with the authorised administrator email and password.
          </p>

          {authError && (
            <div className="mt-5 p-3 border border-[#C95C5C]/40 bg-[#C95C5C]/10 text-xs text-[#F2A6A6] text-left">
              {authError}
            </div>
          )}

          {user && !isAuthorised && (
            <div className="mt-5 p-3 border border-[#C95C5C]/40 bg-[#C95C5C]/10 text-xs text-[#F2A6A6] text-left">
              This Firebase account is not the authorised administrator account.
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="block mt-2 underline text-[#F5F3EE] cursor-pointer"
              >
                Sign out
              </button>
            </div>
          )}

          <form onSubmit={handleEmailLogin} className="mt-7 space-y-3 text-left">
            <label htmlFor="admin-email" className="block text-xs text-[#ABA8A0]">
              Email
            </label>
            <input
              id="admin-email"
              name="email"
              type="email"
              autoComplete="username"
              value={AUTHORISED_ADMIN_EMAIL}
              readOnly
              className="w-full h-11 border border-[#D4AF37]/25 bg-[#070709] px-3 text-sm text-[#F5F3EE] outline-none focus:border-[#D4AF37]"
            />
            <label htmlFor="admin-password" className="block text-xs text-[#ABA8A0]">
              Password
            </label>
            <input
              id="admin-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={256}
              value={adminPassword}
              onChange={(event) => setAdminPassword(event.target.value)}
              className="w-full h-11 border border-[#D4AF37]/25 bg-[#070709] px-3 text-sm text-[#F5F3EE] outline-none focus:border-[#D4AF37]"
            />
            <button
              type="submit"
              disabled={signingIn}
              className="w-full h-12 bg-[#D4AF37] text-[#070709] text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#E8CF87] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {signingIn ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              Sign In to Owner Portal
            </button>
          </form>
          <button
            type="button"
            onClick={() => void handlePasswordReset()}
            disabled={signingIn}
            className="mt-4 text-xs text-[#D4AF37] underline underline-offset-4 disabled:opacity-60 cursor-pointer"
          >
            Reset administrator password
          </button>

          <button
            type="button"
            onClick={onExit}
            className="mt-5 text-xs text-[#8E8C85] hover:text-[#F5F3EE] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Storefront
          </button>
        </div>
      </div>
    );
  }

  // Real calculated KPIs from live Firestore records
  const totalStockUnits = products.reduce((sum, p) => sum + (p.stockQuantity || 0), 0);
  const outOfStockCount = products.filter(
    (p) => p.availability === 'out_of_stock' || p.stockQuantity <= 0,
  ).length;
  const activeDevicesNow = visitorDevices.filter((d) => {
    const ms = timestampToMs(d.lastSeenAt);
    return ms > 0 && nowMs - ms <= 5 * 60 * 1000;
  }).length;
  const orderCounts = {
    total: orders.length,
    pending: orders.filter((o) => o.status === 'pending_review').length,
    approved: orders.filter((o) => o.status === 'approved').length,
    rejected: orders.filter((o) => o.status === 'rejected').length,
    processing: orders.filter((o) => o.status === 'processing').length,
    dispatched: orders.filter((o) => o.status === 'dispatched').length,
    delivered: orders.filter((o) => o.status === 'delivered').length,
  };

  const awaitingApprovalCount = orders.filter((o) => {
    const ref = o.orderReference.trim().toUpperCase();
    const hasSub = paymentSubmissions.some((s) => s.orderReference.trim().toUpperCase() === ref);
    return (
      o.paymentStatus === 'payment_evidence_submitted' ||
      o.paymentStatus === 'payment_under_review' ||
      (o.paymentStatus === 'awaiting_payment' && hasSub)
    );
  }).length;

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'receipts',
      label: 'Payment Receipts',
      icon: FileCheck2,
      badge: awaitingApprovalCount > 0 ? awaitingApprovalCount : undefined,
    },
    { id: 'revenue', label: 'Revenue & Cash Flow', icon: TrendingUp },
    { id: 'orders', label: 'Orders', icon: ShoppingCart },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'products', label: 'Products & Brands', icon: Package },
    { id: 'prices', label: 'Price Management', icon: Tag },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: BarChart3,
      badge: activeDevicesNow > 0 ? activeDevicesNow : undefined,
    },
    { id: 'settings', label: 'Site Content', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#070709] text-[#F5F3EE] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-[260px] shrink-0 bg-[#0A0B0F] border-b lg:border-b-0 lg:border-r border-white/10 p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3 pb-6 border-b border-white/10">
            <img
              src={MVWC_MEDIA.appIcon}
              alt="Luxury Watch House"
              className="w-9 h-9 rounded-[6px] object-cover border border-[#D4AF37]/35"
            />
            <div>
              <p className="font-display text-lg tracking-[0.12em]">LWH Admin</p>
              <p className="text-[11px] text-[#8E8C85] truncate max-w-[160px]">Owner Admin</p>
            </div>
          </div>

          <nav className="mt-5 flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 text-xs tracking-[0.06em] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeTab === item.id
                      ? 'bg-[#D4AF37]/12 text-[#E8CF87] border border-[#D4AF37]/35'
                      : 'text-[#ABA8A0] border border-transparent hover:bg-white/4 hover:text-[#F5F3EE]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="flex-1 text-left">{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="px-1.5 py-0.5 text-[10px] font-mono-tabular bg-[#D4AF37] text-[#070709] font-semibold leading-none">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:flex flex-col gap-2 pt-6 border-t border-white/10">
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-2 px-3 py-2 text-xs text-[#ABA8A0] hover:text-[#F5F3EE] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            View Storefront
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="flex items-center gap-2 px-3 py-2 text-xs text-[#E88B8B] hover:text-red-300 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 max-w-[1280px]">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/10 mb-8">
          <div>
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#D4AF37]">
              LUXURY WATCH HOUSE · OWNED BY MR. VICTORY
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-medium mt-1">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="h-9 px-3 border border-[#D4AF37]/30 bg-[#D4AF37]/8 text-[11px] text-[#E8CF87] font-mono-tabular flex items-center gap-2 whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              <span>{formatLiveClockLagos(nowMs)}</span>
            </div>
            <button
              type="button"
              onClick={loadCatalogData}
              disabled={loadingData}
              className="h-9 px-3.5 border border-white/15 text-xs text-[#F5F3EE] hover:border-[#D4AF37] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              Refresh Catalog
            </button>
            <button
              type="button"
              onClick={onExit}
              className="lg:hidden h-9 px-3.5 border border-white/15 text-xs text-[#ABA8A0] cursor-pointer"
            >
              Store
            </button>
          </div>
        </div>

        {dataError && (
          <div className="mb-6 p-4 border border-[#C95C5C]/40 bg-[#C95C5C]/10 text-xs text-[#F2A6A6]">
            {dataError}
          </div>
        )}

        {seedMessage && (
          <div className="mb-6 p-4 border border-[#4CA66E]/40 bg-[#4CA66E]/10 text-xs text-[#9BE0B5]">
            {seedMessage}
          </div>
        )}

        {activeTab === 'overview' && (
          <div className="space-y-8">
            {awaitingApprovalCount > 0 && (
              <div className="p-5 sm:p-6 border border-[#D4AF37]/45 bg-[#D4AF37]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#D4AF37]">
                    Action Required
                  </p>
                  <h2 className="font-display text-2xl text-[#F5F3EE] mt-0.5">
                    {awaitingApprovalCount} Payment Receipt{awaitingApprovalCount === 1 ? '' : 's'} Waiting for Approval
                  </h2>
                  <p className="text-xs text-[#E8CF87]/90 mt-1">
                    Inspect the submitted receipt images, buyer details, and device info, then click
                    Approve to unlock Step 2.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('receipts')}
                  className="h-11 px-5 bg-[#D4AF37] text-[#070709] text-xs font-semibold uppercase tracking-[0.12em] flex items-center gap-2 shrink-0 cursor-pointer hover:bg-[#E8CF87]"
                >
                  <FileCheck2 className="w-4 h-4" />
                  Review Receipts Now
                </button>
              </div>
            )}

            {/* Database Initialization Prompt if empty */}
            {brands.length === 0 && (
              <div className="p-6 border border-[#D4AF37]/35 bg-[#D4AF37]/6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl text-[#F5F3EE]">
                    Initialize Storefront Catalogue
                  </h2>
                  <p className="text-xs text-[#ABA8A0] mt-1 max-w-xl leading-relaxed">
                    Populate Firestore with all 40 international watch brands, collections, default
                    Nigerian bank transfer settings, and unbranded Studio Showcase preview watches.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeedDefaults}
                  className="h-11 px-5 bg-[#D4AF37] text-[#070709] text-xs font-semibold uppercase tracking-[0.12em] flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
                  Initialize Defaults
                </button>
              </div>
            )}

            {/* Order Status KPIs */}
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#8E8C85] mb-3">
                Order Pipeline (Live Real-Time Sync)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                {[
                  { label: 'Total Orders', val: orderCounts.total },
                  { label: 'Pending', val: orderCounts.pending },
                  { label: 'Approved', val: orderCounts.approved },
                  { label: 'Processing', val: orderCounts.processing },
                  { label: 'Dispatched', val: orderCounts.dispatched },
                  { label: 'Delivered', val: orderCounts.delivered },
                  { label: 'Rejected', val: orderCounts.rejected },
                ].map((k) => (
                  <div key={k.label} className="p-4 border border-white/10 bg-[#0B0C10]">
                    <p className="text-[10px] uppercase tracking-[0.1em] text-[#8E8C85]">{k.label}</p>
                    <p className="mt-2 font-mono-tabular text-2xl text-[#F5F3EE]">{k.val}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Inventory, Visitors & Sales KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                type="button"
                onClick={() => setActiveTab('revenue')}
                className="p-5 border border-[#D4AF37]/35 bg-[#D4AF37]/8 text-left hover:border-[#D4AF37] transition-colors cursor-pointer"
              >
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#E8CF87]">
                  All-Time Online Sales
                </p>
                <p className="mt-2 font-mono-tabular text-2xl sm:text-3xl text-[#F5F3EE]">
                  {formatNaira(
                    orders
                      .filter(
                        (o) =>
                          o.paymentStatus === 'payment_confirmed' ||
                          ['approved', 'processing', 'dispatched', 'delivered'].includes(o.status),
                      )
                      .reduce((sum, o) => sum + (o.total || 0), 0),
                  )}
                </p>
                <p className="text-[11px] text-[#D4AF37] mt-1">Open Revenue &amp; Cash Flow →</p>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('analytics')}
                className="p-5 border border-white/10 bg-[#0B0C10] text-left hover:border-[#D4AF37]/50 transition-colors cursor-pointer"
              >
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#8E8C85]">
                  Unique Visitor Devices
                </p>
                <p className="mt-2 font-mono-tabular text-3xl text-[#D4AF37]">{visitorDevices.length}</p>
                <p className="text-[11px] text-[#89D6A5] mt-1">
                  {activeDevicesNow} active in last 5 min →
                </p>
              </button>
              <div className="p-5 border border-white/10 bg-[#0B0C10]">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#8E8C85]">
                  Available Stock Units
                </p>
                <p className="mt-2 font-mono-tabular text-3xl text-[#F5F3EE]">{totalStockUnits}</p>
                <p className="text-[11px] text-[#8E8C85] mt-1">{products.length} catalog items</p>
              </div>
              <div className="p-5 border border-white/10 bg-[#0B0C10]">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#8E8C85]">
                  Out of Stock
                </p>
                <p className="mt-2 font-mono-tabular text-3xl text-[#E88B8B]">{outOfStockCount}</p>
              </div>
            </div>

            {/* Recent Orders */}
            <div className="border border-white/10 bg-[#0B0C10] overflow-x-auto">
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
                <h2 className="font-display text-2xl text-[#F5F3EE]">Recent Orders</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="text-xs text-[#D4AF37] hover:text-[#E8CF87] cursor-pointer"
                >
                  Manage All
                </button>
              </div>
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-white/8">
                  {orders.length === 0 ? (
                    <tr>
                      <td className="py-10 text-center text-[#8E8C85]">
                        No orders submitted yet.
                      </td>
                    </tr>
                  ) : (
                    orders.slice(0, 6).map((o) => (
                      <tr key={o.id} className="hover:bg-white/4">
                        <td className="py-3 px-5 font-mono-tabular text-[#E8CF87]">
                          {o.orderReference}
                        </td>
                        <td className="py-3 px-5 text-[#F5F3EE]">{o.customerName}</td>
                        <td className="py-3 px-5 font-mono-tabular text-right">
                          {o.total > 0 ? formatMoney(o.total, o.currency) : 'On review'}
                        </td>
                        <td className="py-3 px-5">
                          <span className={`px-2 py-1 text-[11px] border ${orderStatusTone(o.status)}`}>
                            {orderStatusLabel(o.status)}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-[#8E8C85] tabular-nums whitespace-nowrap">
                          <span>{formatTimestamp(o.createdAt)}</span>
                          <span className="block text-[10px] text-[#D4AF37]/80">
                            {formatRelativeTime(o.createdAt, nowMs)}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'receipts' && (
          <AdminReceiptsTab
            orders={orders}
            submissions={paymentSubmissions}
            nowMs={nowMs}
            onRefresh={loadCatalogData}
          />
        )}

        {activeTab === 'revenue' && (
          <AdminRevenueTab
            orders={orders}
            financeEntries={financeEntries}
            onRefresh={loadCatalogData}
          />
        )}

        {activeTab === 'orders' && (
          <AdminOrdersTab
            orders={orders}
            nowMs={nowMs}
            onRefresh={loadCatalogData}
            onOpenPayments={() => setActiveTab('receipts')}
          />
        )}

        {activeTab === 'payments' && (
          <AdminPaymentsTab
            orders={orders}
            submissions={paymentSubmissions}
            nowMs={nowMs}
            onRefresh={loadCatalogData}
          />
        )}

        {activeTab === 'products' && (
          <AdminProductsTab
            products={products}
            brands={brands}
            categories={categories}
            onRefresh={async () => {
              await loadCatalogData();
              await onPublicDataChanged();
            }}
          />
        )}

        {activeTab === 'prices' && (
          <AdminPricesTab
            products={products}
            onRefresh={async () => {
              await loadCatalogData();
              await onPublicDataChanged();
            }}
          />
        )}

        {activeTab === 'analytics' && (
          <AdminAnalyticsTab
            events={events}
            visitorDevices={visitorDevices}
            orders={orders}
            nowMs={nowMs}
          />
        )}

        {activeTab === 'settings' && (
          <AdminSettingsTab
            settings={settings}
            onSaved={(next) => {
              onSettingsUpdated(next);
            }}
          />
        )}
      </main>
    </div>
  );
}
