export type CurrencyCode = 'NGN';

export type WatchCondition = 'New' | 'Unworn' | 'Pre-Owned' | 'Exhibition';

export type ProductAvailability =
  | 'in_stock'
  | 'low_stock'
  | 'reserved'
  | 'out_of_stock'
  | 'by_request';

export type OrderStatus =
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'processing'
  | 'dispatched'
  | 'delivered';

export type PaymentStatus =
  | 'awaiting_payment'
  | 'payment_evidence_submitted'
  | 'payment_under_review'
  | 'payment_confirmed'
  | 'payment_rejected'
  | 'refund_pending'
  | 'refunded'
  | 'awaiting_payment_integration'
  | 'pending_verification';

export type PaymentMethodId = 'bank_transfer';

export type PriceTier = 'luxury' | 'affordable';

export type PriceVerificationStatus =
  | 'approved'
  | 'draft_pending_approval'
  | 'rejected'
  | 'missing_price';

export interface ProductImage {
  url: string;
  label: string;
  view: 'front' | 'side' | 'rear' | 'detail' | 'bracelet';
}

export interface BrandRecord {
  id: string;
  name: string;
  slug: string;
  origin: string;
  description: string;
  collections?: string[];
  featured: boolean;
  sortOrder: number;
  active: boolean;
  updatedAt?: unknown;
}

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  active: boolean;
  updatedAt?: unknown;
}

export interface ProductRecord {
  id: string;
  brandId: string;
  brandName: string;
  name: string;
  model: string;
  collectionName?: string;
  referenceNumber: string;
  description: string;
  categoryIds: string[];
  images: ProductImage[];
  caseMaterial: string;
  caseDiameter: string;
  dialColor?: string;
  movementType: string;
  waterResistance: string;
  braceletDetails: string;
  availableColors: string[];
  condition: WatchCondition;
  price: number;
  currency: CurrencyCode;
  stockQuantity: number;
  availability: ProductAvailability;
  warrantyInfo: string;
  authenticityInfo: string;
  deliveryInfo: string;
  featured: boolean;
  published: boolean;
  archived: boolean;
  isStudioPreview: boolean;
  isReadyStock?: boolean;
  videoUrl?: string;
  priceTier?: PriceTier;
  baseProductId?: string;
  affordableOnly?: boolean;
  priceVerificationStatus?: PriceVerificationStatus;
  sourceCurrency?: string;
  sourcePrice?: number;
  sourceExchangeRate?: number;
  sourceName?: string;
  researchDate?: string;
  imageNeedsVerification?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  brandName: string;
  name: string;
  referenceNumber: string;
  color: string;
  unitPrice: number;
  currency: CurrencyCode;
  quantity: number;
  imageUrl: string;
  maxStock: number;
  tier?: PriceTier;
}

export interface OrderItem {
  productId: string;
  brandName: string;
  name: string;
  referenceNumber: string;
  color: string;
  unitPrice: number;
  currency: CurrencyCode;
  quantity: number;
  imageUrl: string;
}

export interface BuyerDeviceInfo {
  deviceCategory: 'Mobile' | 'Tablet' | 'Desktop';
  browserCategory: string;
  osCategory: string;
  screenSize: string;
  userAgentShort: string;
}

export interface OrderRecord {
  id: string;
  orderReference: string;
  idempotencyKey: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryState: string;
  deliveryCountry: string;
  deliveryMethod: string;
  customerNotes: string;
  items: OrderItem[];
  currency: CurrencyCode;
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethodId;
  paymentNotes?: string;
  paymentVerifiedAt?: string;
  evidenceUrl?: string;
  senderName?: string;
  transferNote?: string;
  deviceInfo?: BuyerDeviceInfo;
  internalNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentSubmissionRecord {
  id: string;
  orderReference: string;
  idempotencyKey: string;
  paymentMethod: PaymentMethodId;
  amount: number;
  currency: CurrencyCode;
  senderName: string;
  transferNote: string;
  evidenceUrl: string;
  deviceInfo?: BuyerDeviceInfo;
  status: PaymentStatus;
  adminNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderStatusPublicItem {
  productId: string;
  brandName: string;
  name: string;
  color: string;
  quantity: number;
  imageUrl: string;
}

export interface OrderStatusPublicRecord {
  orderReference: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  total: number;
  currency: CurrencyCode;
  evidenceUrl: string;
  items: OrderStatusPublicItem[];
  updatedAt?: unknown;
}

export interface OrderHistoryRecord {
  id: string;
  orderId: string;
  fromStatus: string;
  toStatus: OrderStatus;
  note: string;
  actorEmail: string;
  createdAt?: unknown;
}

export type FinanceEntryType = 'inflow' | 'outflow';

export interface FinanceEntryRecord {
  id: string;
  type: FinanceEntryType;
  category: string;
  amount: number;
  currency: CurrencyCode;
  description: string;
  entryDate: string; // YYYY-MM-DD
  orderReference: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AnalyticsEventType =
  | 'page_view'
  | 'product_view'
  | 'add_to_cart'
  | 'checkout_start'
  | 'order_submitted'
  | 'search';

export interface AnalyticsEventRecord {
  id?: string;
  sessionId: string;
  eventType: AnalyticsEventType;
  pagePath: string;
  productId: string;
  productName: string;
  searchQuery: string;
  deviceCategory: 'Mobile' | 'Tablet' | 'Desktop';
  browserCategory: string;
  osCategory: string;
  createdAt?: unknown;
}

export interface VisitorDeviceRecord {
  id?: string;
  deviceId: string;
  deviceCategory: 'Mobile' | 'Tablet' | 'Desktop';
  deviceLabel: string;
  browserCategory: string;
  osCategory: string;
  screenSize: string;
  lastPage: string;
  visitCount: number;
  firstSeenAt?: unknown;
  lastSeenAt?: unknown;
}

export interface ShippingOption {
  id: string;
  label: string;
  region: string;
  feeUsd: number;
  estimatedDays: string;
}

export interface WebsiteSettings {
  businessName: string;
  shortName: string;
  tagline: string;
  heroHeadline: string;
  heroSubtitle: string;
  promoBanner: string;
  promoBannerEnabled: boolean;
  aboutHeading: string;
  aboutBody: string;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  showroomLocation: string;
  businessHours: string;
  defaultCurrency: CurrencyCode;
  supportedCurrencies: CurrencyCode[];
  deliveryInfo: string;
  shippingOptions: ShippingOption[];
  privacyNotice: string;
  paymentNotice: string;
  introAnimationEnabled: boolean;
  bankTransferEnabled?: boolean;
  bankAccountNumber?: string;
  bankAccountName?: string;
  bankName?: string;
  bankNameVerified?: boolean;
  paymentInstructions?: string;
  evidenceUploadEnabled?: boolean;
  updatedAt?: unknown;
}

export interface PriceRangeBucket {
  id: string;
  label: string;
  min: number;
  max: number | null;
}

export interface ResearchedWatchEntry {
  id: string;
  brandId: string;
  brandName: string;
  collectionName: string;
  name: string;
  model: string;
  referenceNumber: string;
  caseDiameter: string;
  caseMaterial: string;
  dialColor: string;
  movementType: string;
  waterResistance: string;
  braceletDetails: string;
  sourceCurrency: 'USD';
  sourcePriceUsd: number;
  exchangeRateNgn: number;
  estimatedNgn: number;
  sourceName: string;
  researchDate: string;
  categoryIds: string[];
  description: string;
}
