import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  Loader2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { CartItem, WebsiteSettings } from '../../shared/types';
import {
  computeLowBudgetDeliveryFee,
  resolveOrderDeliveryFee,
} from '../../shared/affordablePricing';
import {
  formatNaira,
  generateOrderReference,
  isValidNigerianPhone,
  NIGERIAN_STATES,
  resolveReceiptImageUrl,
} from '../lib/format';
import {
  submitGuestOrder,
  uploadPaymentEvidenceFile,
  verifyOrderTotalsOnServer,
  verifyPaymentReceiptImage,
} from '../lib/firestoreService';
import { detectDeviceInfo } from '../lib/analytics';
import { parseReadableFirestoreError } from '../lib/firebase';
import { saveRecentCustomerOrder } from '../lib/orderTracker';
import { SafeImage } from './SafeImage';

interface CheckoutViewProps {
  items: CartItem[];
  settings: WebsiteSettings;
  onBack: () => void;
  onOrderSuccess: (orderReference: string) => void;
  onTrackOrder?: (orderReference: string) => void;
}

interface ConfirmedOrderInfo {
  orderReference: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  deliveryMethod: string;
  customerName: string;
  deliveryState: string;
  evidenceUrl: string;
  senderName: string;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

export function CheckoutView({
  items,
  settings,
  onBack,
  onOrderSuccess,
  onTrackOrder,
}: CheckoutViewProps) {
  const shippingOptions =
    settings.shippingOptions.length > 0
      ? settings.shippingOptions
      : [
          {
            id: 'nationwide-insured',
            label: 'Nationwide Insured Delivery',
            region: 'All 36 Nigerian States',
            feeUsd: 0,
            estimatedDays: '2–5 working days',
          },
        ];

  // Stable order reference & idempotency key for this checkout session so Narration matches receipt
  const orderReference = useMemo(() => generateOrderReference(), []);
  const idempotencyKey = useMemo(
    () => `ord_${Date.now().toString(36)}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
    [],
  );

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryCity, setDeliveryCity] = useState('');
  const [deliveryState, setDeliveryState] = useState('Lagos');
  const [shippingId, setShippingId] = useState(shippingOptions[0].id);
  const [customDeliveryDetails, setCustomDeliveryDetails] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');

  // Mandatory bank transfer receipt image fields
  const [senderName, setSenderName] = useState('');
  const [transferNote, setTransferNote] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState('');
  const [receiptCheckStatus, setReceiptCheckStatus] = useState<
    'idle' | 'checking' | 'approved' | 'rejected' | 'error'
  >('idle');
  const [receiptDetectedBank, setReceiptDetectedBank] = useState('');
  const [receiptCheckMessage, setReceiptCheckMessage] = useState('');
  const [receiptVerificationToken, setReceiptVerificationToken] = useState('');
  const receiptCheckSeq = useRef(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<ConfirmedOrderInfo | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
    };
  }, [receiptPreviewUrl]);

  const selectedShipping = shippingId ? shippingOptions.find((o) => o.id === shippingId) : undefined;
  const { fee: lowBudgetDeliveryFee, lowBudgetCount } = useMemo(
    () => computeLowBudgetDeliveryFee(items),
    [items],
  );
  const deliveryFee = resolveOrderDeliveryFee(
    Number(selectedShipping?.feeUsd || 0),
    selectedShipping?.id || '',
    lowBudgetDeliveryFee,
  );
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const total = subtotal + deliveryFee;

  const accountNumber = settings.bankAccountNumber || '1631801080';
  const accountName = settings.bankAccountName || 'CHIEMELIE VICTORY MBANUGO';
  const bankName = settings.bankName?.trim() || 'Access Bank';
  const servicePhone = settings.contactPhone?.trim() || '08107753090';

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handlePickReceipt = async (file: File | null) => {
    const seq = ++receiptCheckSeq.current;
    setError('');
    setReceiptVerificationToken('');
    setReceiptDetectedBank('');
    setReceiptCheckMessage('');

    if (!file) {
      if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
      setReceiptFile(null);
      setReceiptPreviewUrl('');
      setReceiptCheckStatus('idle');
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setReceiptCheckStatus('rejected');
      setReceiptCheckMessage(
        'Please upload a clear payment receipt IMAGE (JPEG, PNG, or WebP screenshot).',
      );
      setError('Please upload a clear payment receipt IMAGE (JPEG, PNG, or WebP screenshot).');
      return;
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      setReceiptCheckStatus('rejected');
      setReceiptCheckMessage('Receipt image must be 5 MB or smaller.');
      setError('Receipt image must be 5 MB or smaller.');
      return;
    }

    if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
    setReceiptFile(file);
    setReceiptPreviewUrl(URL.createObjectURL(file));
    setReceiptCheckStatus('checking');

    try {
      const result = await verifyPaymentReceiptImage(file);
      if (seq !== receiptCheckSeq.current) return;

      if (!result.approved) {
        setReceiptCheckStatus('rejected');
        setReceiptDetectedBank('');
        setReceiptVerificationToken('');
        setReceiptCheckMessage(result.reason);
        setError(result.reason);
        return;
      }

      setReceiptCheckStatus('approved');
      setReceiptDetectedBank(result.detectedBankName);
      setReceiptCheckMessage(result.reason);
      setReceiptVerificationToken(result.verificationToken || '');
    } catch (err) {
      if (seq !== receiptCheckSeq.current) return;
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not verify the receipt right now. Please try again.';
      setReceiptCheckStatus('error');
      setReceiptCheckMessage(msg);
      setError(msg);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || items.length === 0) return;

    setError('');
    if (customerName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!isValidNigerianPhone(customerPhone.trim())) {
      setError(
        'Please enter a valid Nigerian phone or WhatsApp number (e.g. 0803 123 4567 or +2348031234567).',
      );
      return;
    }
    if (deliveryAddress.trim().length < 5 || deliveryCity.trim().length < 2) {
      setError('Please complete your street address and city.');
      return;
    }
    if (!selectedShipping && customDeliveryDetails.trim().length < 3) {
      setError('Please select a delivery option or enter your own delivery location details.');
      return;
    }
    if (!receiptFile) {
      setError(
        'Payment receipt image is compulsory. Please transfer to Access Bank and upload your receipt screenshot before submitting your order.',
      );
      document.getElementById('receipt-upload-section')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (receiptCheckStatus === 'checking') {
      setError('Please wait a moment while we verify your bank payment receipt.');
      return;
    }
    if (receiptCheckStatus !== 'approved') {
      setError(
        receiptCheckMessage ||
          'This receipt could not be verified as a Nigerian local, fintech, or international bank receipt (e.g. Access Bank, OPay, GTBank, Kuda, Wise). Please upload a valid bank transfer receipt.',
      );
      document.getElementById('receipt-upload-section')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    const resolvedSenderName = senderName.trim() || customerName.trim();
    if (resolvedSenderName.length < 2) {
      setError('Please enter the sender account name used for the bank transfer.');
      return;
    }

    setSubmitting(true);
    try {
      // 1. Recalculate authoritative NGN prices & delivery fee on server
      const verified = await verifyOrderTotalsOnServer(
        items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        shippingId,
      );

      // 2. Upload verified receipt image to server (server re-verifies token/image hash)
      const uploadedEvidenceUrl = await uploadPaymentEvidenceFile(
        orderReference,
        receiptFile,
        receiptVerificationToken,
      );

      // 3. Detect buyer device details for admin verification
      const deviceInfo = detectDeviceInfo();

      const priceById = new Map(verified.items.map((vi) => [vi.productId, vi.unitPrice]));
      const orderItems = items.map((item) => ({
        productId: item.productId,
        brandName: item.brandName,
        name:
          item.tier === 'affordable' && !item.name.includes('(Affordable Edition)')
            ? `${item.name} (Affordable Edition)`
            : item.name,
        referenceNumber: item.referenceNumber,
        color: item.color,
        unitPrice: priceById.get(item.productId) ?? item.unitPrice,
        currency: 'NGN' as const,
        quantity: item.quantity,
        imageUrl: item.imageUrl,
      }));

      const resolvedDeliveryMethod = selectedShipping
        ? verified.deliveryMethod || selectedShipping.label
        : customDeliveryDetails.trim().slice(0, 100) || 'Custom Delivery Details';

      // 4. Atomically save order + payment_submissions + order_status with receipt image & device details
      const saved = await submitGuestOrder({
        idempotencyKey,
        orderReference,
        customerName,
        customerEmail,
        customerPhone,
        deliveryAddress,
        deliveryCity,
        deliveryState,
        deliveryCountry: 'Nigeria',
        deliveryMethod: resolvedDeliveryMethod,
        customerNotes,
        items: orderItems,
        currency: 'NGN',
        subtotal: verified.subtotal,
        deliveryFee: verified.deliveryFee,
        total: verified.total,
        evidenceUrl: uploadedEvidenceUrl,
        senderName: resolvedSenderName,
        transferNote: transferNote.trim(),
        deviceInfo,
      });

      saveRecentCustomerOrder({
        orderReference: saved.orderReference,
        total: verified.total,
        currency: 'NGN',
        evidenceUrl: uploadedEvidenceUrl,
        items: orderItems.map((oi) => ({
          productId: oi.productId,
          brandName: oi.brandName,
          name: oi.name,
          color: oi.color,
          quantity: oi.quantity,
          imageUrl: oi.imageUrl,
        })),
        createdAt: new Date().toISOString(),
      });

      setConfirmed({
        orderReference: saved.orderReference,
        subtotal: verified.subtotal,
        deliveryFee: verified.deliveryFee,
        total: verified.total,
        deliveryMethod: resolvedDeliveryMethod,
        customerName: customerName.trim(),
        deliveryState,
        evidenceUrl: uploadedEvidenceUrl,
        senderName: resolvedSenderName,
      });
      onOrderSuccess(saved.orderReference);
    } catch (err) {
      setError(
        err instanceof Error && !err.message.includes('Firebase')
          ? err.message
          : parseReadableFirestoreError(err),
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <div className="min-h-screen bg-[#070709] pt-[108px] pb-24 px-5">
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="border border-[#D4AF37]/35 bg-[#0C0D11] p-7 sm:p-10 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-[#D4AF37] mx-auto stroke-[1.4]" />
            <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase">
              Order &amp; Payment Receipt Submitted
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#F5F3EE]">
              Thank You, {confirmed.customerName}
            </h1>
            <p className="text-sm text-[#ABA8A0] leading-relaxed">
              Your order for{' '}
              <strong className="text-[#E8CF87] font-mono-tabular">
                {formatNaira(confirmed.total)}
              </strong>{' '}
              and your payment receipt screenshot have been sent to Mr. Victory&rsquo;s Admin
              Dashboard for verification.
            </p>

            <div className="inline-flex flex-wrap items-center justify-center gap-3 border border-[#D4AF37]/35 bg-[#070709] px-5 py-3">
              <span className="font-mono-tabular text-lg tracking-[0.12em] text-[#E8CF87]">
                {confirmed.orderReference}
              </span>
              <button
                type="button"
                onClick={() => copyValue('ref', confirmed.orderReference)}
                className="text-[11px] uppercase tracking-[0.1em] text-[#ABA8A0] hover:text-[#D4AF37] flex items-center gap-1 cursor-pointer"
              >
                {copiedField === 'ref' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#89D6A5]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Ref
                  </>
                )}
              </button>
            </div>

            <div className="text-xs text-[#9C9A93] tabular-nums">
              Subtotal: {formatNaira(confirmed.subtotal)} · Delivery:{' '}
              {confirmed.deliveryFee > 0 ? formatNaira(confirmed.deliveryFee) : 'Confirmed on review'}{' '}
              · Sender: <span className="text-[#F5F3EE]">{confirmed.senderName}</span>
            </div>
          </div>

          {/* Saved Payment Receipt Preview */}
          <div className="border border-white/12 bg-[#0B0C10] p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#D4AF37]">
                  Submitted Payment Proof
                </p>
                <h2 className="font-display text-2xl text-[#F5F3EE] mt-0.5">
                  Your Receipt Is Under Review
                </h2>
              </div>
              <span className="px-2.5 py-1 text-[10px] uppercase tracking-[0.1em] border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#E8CF87]">
                Pending Approval
              </span>
            </div>

            <div className="border border-white/10 bg-[#050507] p-3 flex justify-center">
              <img
                src={resolveReceiptImageUrl(confirmed.evidenceUrl)}
                alt={`Payment receipt for ${confirmed.orderReference}`}
                className="max-h-72 w-auto object-contain"
              />
            </div>

            <p className="text-xs text-[#ABA8A0] leading-relaxed">
              Once our admin checks your receipt and approves your payment, your{' '}
              <strong className="text-[#F5F3EE]">Step 2 Post-Payment Dashboard</strong> unlocks
              automatically so you can select your watch photo(s) and send both your receipt and
              watch photo to <strong className="text-[#E8CF87]">{servicePhone}</strong> on WhatsApp.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            {onTrackOrder && (
              <button
                type="button"
                onClick={() => onTrackOrder(confirmed.orderReference)}
                className="w-full sm:w-auto h-12 px-7 bg-[#D4AF37] text-[#070709] text-xs font-semibold tracking-[0.14em] uppercase hover:bg-[#E8CF87] transition-colors cursor-pointer"
              >
                Open Step 2 Dashboard &amp; Track Approval
              </button>
            )}
            <button
              type="button"
              onClick={onBack}
              className="w-full sm:w-auto h-12 px-8 border border-white/20 text-[#F5F3EE] text-xs font-semibold tracking-[0.16em] uppercase hover:border-[#D4AF37] hover:text-[#E8CF87] transition-colors cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>

          <p className="text-center text-xs text-[#8E8C85]">
            Customer Service &amp; Custom Watches:{' '}
            <strong className="text-[#E8CF87]">{servicePhone}</strong>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070709] pt-[96px] pb-24">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs tracking-[0.14em] uppercase text-[#ABA8A0] hover:text-[#D4AF37] mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Return to Catalogue
        </button>

        <div className="pb-8 border-b border-white/10">
          <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-2">
            Nigeria Only · Receipt Image Required · Prices in Naira (₦)
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#F5F3EE]">
            Checkout &amp; Payment Proof
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-[#ABA8A0] max-w-2xl">
            Every order requires a bank transfer to <strong className="text-[#E8CF87]">{bankName}</strong>{' '}
            and a clear payment receipt screenshot before submission — on mobile, tablet, or desktop.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-8">
            {error && (
              <div className="p-4 border border-[#C95C5C]/45 bg-[#C95C5C]/12 text-xs text-[#F2A6A6] leading-relaxed">
                {error}
              </div>
            )}

            {/* Step 1: Customer & Delivery Details */}
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <p className="text-xs uppercase tracking-[0.16em] text-[#D4AF37] font-medium">
                  Step 1 · Buyer &amp; Delivery Details
                </p>
                <span className="text-[11px] font-mono-tabular text-[#8E8C85]">
                  Ref: {orderReference}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] tracking-[0.14em] uppercase text-[#8E8C85] mb-2">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full h-11 px-3.5 bg-[#0F1014] border border-white/12 text-sm text-[#F5F3EE] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] tracking-[0.14em] uppercase text-[#8E8C85] mb-2">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={160}
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full h-11 px-3.5 bg-[#0F1014] border border-white/12 text-sm text-[#F5F3EE] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] tracking-[0.14em] uppercase text-[#8E8C85] mb-2">
                    Nigerian Phone / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={40}
                    placeholder="0803 123 4567"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full h-11 px-3.5 bg-[#0F1014] border border-white/12 text-sm text-[#F5F3EE] placeholder:text-[#6E6D68] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] tracking-[0.14em] uppercase text-[#8E8C85] mb-2">
                    Delivery Street Address *
                  </label>
                  <textarea
                    required
                    rows={2}
                    maxLength={400}
                    placeholder="House number, street, landmark..."
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    className="w-full p-3.5 bg-[#0F1014] border border-white/12 text-sm text-[#F5F3EE] placeholder:text-[#6E6D68] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] tracking-[0.14em] uppercase text-[#8E8C85] mb-2">
                    City / Area *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    placeholder="e.g. Lekki, Wuse, Ikeja"
                    value={deliveryCity}
                    onChange={(e) => setDeliveryCity(e.target.value)}
                    className="w-full h-11 px-3.5 bg-[#0F1014] border border-white/12 text-sm text-[#F5F3EE] placeholder:text-[#6E6D68] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] tracking-[0.14em] uppercase text-[#8E8C85] mb-2">
                    State (Nigeria) *
                  </label>
                  <select
                    value={deliveryState}
                    onChange={(e) => setDeliveryState(e.target.value)}
                    className="w-full h-11 px-3 bg-[#0F1014] border border-white/12 text-sm text-[#F5F3EE] focus:outline-none focus:border-[#D4AF37]"
                  >
                    {NIGERIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                  <p className="text-[11px] tracking-[0.14em] uppercase text-[#8E8C85]">
                    Delivery Option (Nigeria)
                  </p>
                  <p className="text-[11px] text-[#7D7B74]">
                    Tap again to deselect &amp; enter your own
                  </p>
                </div>
                <div className="space-y-2.5" role="radiogroup" aria-label="Delivery Option">
                  {shippingOptions.map((opt) => {
                    const isSelected = shippingId === opt.id;
                    const optionFee = resolveOrderDeliveryFee(
                      Number(opt.feeUsd || 0),
                      opt.id,
                      lowBudgetDeliveryFee,
                    );
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setShippingId((prev) => (prev === opt.id ? '' : opt.id))}
                        className={`w-full text-left flex items-center justify-between gap-4 p-4 border cursor-pointer transition-colors ${
                          isSelected
                            ? 'border-[#D4AF37] bg-[#D4AF37]/8'
                            : 'border-white/12 bg-[#0F1014] hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                              isSelected ? 'border-[#D4AF37]' : 'border-white/30'
                            }`}
                          >
                            {isSelected && <span className="w-2 h-2 rounded-full bg-[#D4AF37]" />}
                          </span>
                          <div>
                            <p className="text-sm text-[#F5F3EE]">{opt.label}</p>
                            <p className="text-xs text-[#8E8C85]">
                              {opt.region} · {opt.estimatedDays}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono-tabular text-xs text-[#E8CF87] shrink-0">
                          {optionFee > 0
                            ? formatNaira(optionFee)
                            : opt.id === 'private-pickup'
                              ? '₦0 (Pickup)'
                              : 'Confirmed'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {!selectedShipping && (
                  <div className="mt-3 p-4 border border-[#D4AF37]/40 bg-[#0F1014] space-y-2">
                    <label
                      htmlFor="customDeliveryDetails"
                      className="block text-[11px] tracking-[0.14em] uppercase text-[#E8CF87]"
                    >
                      Your Custom Delivery Location / Option *
                    </label>
                    <input
                      id="customDeliveryDetails"
                      type="text"
                      maxLength={100}
                      required
                      value={customDeliveryDetails}
                      onChange={(e) => setCustomDeliveryDetails(e.target.value)}
                      placeholder="e.g. Peace Mass / GIG park, Ojota, or preferred dispatch rider"
                      className="w-full h-11 px-3.5 bg-[#070709] border border-white/15 text-sm text-[#F5F3EE] placeholder:text-[#6E6D68] focus:outline-none focus:border-[#D4AF37]"
                    />
                    <p className="text-[11px] text-[#8E8C85]">
                      {lowBudgetDeliveryFee > 0
                        ? `Flat delivery fee of ${formatNaira(lowBudgetDeliveryFee)} applies regardless of how many low-budget watches you order.`
                        : 'Your delivery fee will be confirmed upon order review.'}
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] tracking-[0.14em] uppercase text-[#8E8C85] mb-2">
                  Additional Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Preferred delivery time, gift packaging note..."
                  className="w-full p-3.5 bg-[#0F1014] border border-white/12 text-sm text-[#F5F3EE] placeholder:text-[#6E6D68] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            {/* Step 2: Mandatory Bank Transfer & Receipt Image Submission */}
            <div
              id="receipt-upload-section"
              className="space-y-5 border border-[#D4AF37]/40 bg-[#0B0C10] p-5 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                <p className="text-xs uppercase tracking-[0.16em] text-[#D4AF37] font-medium">
                  Step 2 · Bank Transfer &amp; Payment Receipt Image
                </p>
                <span className="px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] bg-[#D4AF37] text-[#070709] font-semibold">
                  Compulsory
                </span>
              </div>

              {/* Bank Account Card */}
              <div className="border border-white/12 divide-y divide-white/10 bg-[#070709]">
                <div className="p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#8E8C85]">Bank Name</p>
                    <p className="text-sm font-medium text-[#F5F3EE] mt-0.5">{bankName}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#8E8C85]">
                      Amount to Transfer
                    </p>
                    <p className="font-mono-tabular text-base font-semibold text-[#D4AF37] mt-0.5">
                      {formatNaira(total)}
                    </p>
                  </div>
                </div>

                <div className="p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#8E8C85]">
                      Account Number
                    </p>
                    <p className="font-mono-tabular text-lg text-[#E8CF87] tracking-[0.06em]">
                      {accountNumber}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyValue('acctNum', accountNumber)}
                    className="h-8 px-3 border border-[#D4AF37]/40 text-[10px] uppercase tracking-[0.1em] text-[#E8CF87] hover:bg-[#D4AF37] hover:text-[#070709] transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {copiedField === 'acctNum' ? (
                      <>
                        <Check className="w-3 h-3" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>

                <div className="p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#8E8C85]">
                      Account Name
                    </p>
                    <p className="text-sm text-[#F5F3EE] font-medium break-words">{accountName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyValue('acctName', accountName)}
                    className="h-8 px-3 border border-white/20 text-[10px] uppercase tracking-[0.1em] text-[#F5F3EE] hover:border-[#D4AF37] transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {copiedField === 'acctName' ? (
                      <>
                        <Check className="w-3 h-3 text-[#89D6A5]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>

                <div className="p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#8E8C85]">
                      Transfer Narration (Use This Ref)
                    </p>
                    <p className="font-mono-tabular text-xs text-[#E8CF87] mt-0.5">
                      {orderReference}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyValue('narration', orderReference)}
                    className="h-8 px-3 border border-white/20 text-[10px] uppercase tracking-[0.1em] text-[#F5F3EE] hover:border-[#D4AF37] transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {copiedField === 'narration' ? (
                      <>
                        <Check className="w-3 h-3 text-[#89D6A5]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Sender & Transfer Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1.5">
                    Sender Account Name *
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    placeholder={customerName || 'Name on sending bank account'}
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    className="w-full h-10 px-3 bg-[#101114] border border-white/12 text-xs text-[#F5F3EE] placeholder:text-[#6E6D68] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1.5">
                    Sending Bank / Session ID (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={400}
                    placeholder="e.g. GTBank, 10:15 AM..."
                    value={transferNote}
                    onChange={(e) => setTransferNote(e.target.value)}
                    className="w-full h-10 px-3 bg-[#101114] border border-white/12 text-xs text-[#F5F3EE] placeholder:text-[#6E6D68] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              {/* Mandatory Receipt Image Picker */}
              <div className="space-y-2">
                <label className="block text-[11px] uppercase tracking-[0.14em] text-[#E8CF87] font-medium">
                  Upload Payment Receipt Image (JPEG, PNG, or WebP) *
                </label>

                {receiptPreviewUrl && receiptFile ? (
                  <div
                    className={`border bg-[#070709] p-4 space-y-3 ${
                      receiptCheckStatus === 'approved'
                        ? 'border-[#539E70]/70'
                        : receiptCheckStatus === 'rejected' || receiptCheckStatus === 'error'
                          ? 'border-[#C95C5C]/70'
                          : 'border-[#D4AF37]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        {receiptCheckStatus === 'checking' && (
                          <p className="text-xs text-[#E8CF87] font-medium flex items-center gap-1.5">
                            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                            Checking bank receipt format...
                          </p>
                        )}
                        {receiptCheckStatus === 'approved' && (
                          <p className="text-xs text-[#89D6A5] font-medium flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            Receipt Ready for Admin Review
                            {receiptDetectedBank ? ` · ${receiptDetectedBank}` : ''}
                          </p>
                        )}
                        {receiptCheckStatus === 'rejected' && (
                          <p className="text-xs text-[#F2A6A6] font-medium flex items-center gap-1.5">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            Receipt Rejected — Not a Valid Bank Receipt
                          </p>
                        )}
                        {receiptCheckStatus === 'error' && (
                          <p className="text-xs text-[#F2A6A6] font-medium flex items-center gap-1.5">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            Verification Unavailable — Please Retry
                          </p>
                        )}
                        <p className="text-[11px] text-[#ABA8A0] truncate mt-0.5">
                          {receiptFile.name} ({Math.max(1, Math.round(receiptFile.size / 1024))} KB)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handlePickReceipt(null)}
                        className="h-8 px-3 border border-[#C95C5C]/40 text-[11px] text-[#F2A6A6] hover:bg-[#C95C5C]/15 flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Replace
                      </button>
                    </div>
                    {receiptCheckMessage && (
                      <p
                        className={`text-xs leading-relaxed p-2.5 border ${
                          receiptCheckStatus === 'approved'
                            ? 'border-[#539E70]/35 bg-[#539E70]/10 text-[#C8EDD7]'
                            : 'border-[#C95C5C]/40 bg-[#C95C5C]/10 text-[#F8CACA]'
                        }`}
                      >
                        {receiptCheckMessage}
                      </p>
                    )}
                    <img
                      src={receiptPreviewUrl}
                      alt="Selected payment receipt preview"
                      className="w-full max-h-64 object-contain bg-[#050507] border border-white/10"
                    />
                    {receiptCheckStatus === 'error' && (
                      <button
                        type="button"
                        onClick={() => void handlePickReceipt(receiptFile)}
                        className="h-9 px-4 border border-[#D4AF37]/50 text-[11px] uppercase tracking-[0.12em] text-[#E8CF87] hover:bg-[#D4AF37] hover:text-[#070709] transition-colors cursor-pointer"
                      >
                        Retry Bank Receipt Check
                      </button>
                    )}
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-[#D4AF37]/45 bg-[#070709] hover:border-[#D4AF37] px-5 py-8 text-center cursor-pointer transition-colors">
                    <ImagePlus className="w-8 h-8 text-[#D4AF37]" />
                    <span className="text-sm text-[#F5F3EE] font-medium">
                      Tap to Upload Transfer Receipt Screenshot *
                    </span>
                    <span className="text-[11px] text-[#8E8C85]">
                      Accepts Nigerian local, fintech &amp; international bank receipts (e.g. Access, GTBank, OPay, Kuda, Wise)
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      required
                      className="hidden"
                      onChange={(e) => void handlePickReceipt(e.target.files?.[0] || null)}
                    />
                  </label>
                )}
              </div>

              <div className="flex items-start gap-2.5 text-[11px] text-[#8E8C85] leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <span>
                  Every uploaded receipt is checked automatically to confirm it matches a real
                  Nigerian or international bank receipt before reaching Mr. Victory&rsquo;s Admin
                  Dashboard. We will never ask for your PIN, card details, or OTP. Need help?
                  Call/WhatsApp <strong className="text-[#E8CF87]">{servicePhone}</strong>.
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || items.length === 0 || !receiptFile || receiptCheckStatus !== 'approved'}
              className="w-full h-13 bg-[#D4AF37] text-[#070709] text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#E8CF87] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Uploading Receipt &amp; Submitting Order...
                </>
              ) : receiptCheckStatus === 'checking' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying Bank Receipt...
                </>
              ) : receiptCheckStatus === 'approved' ? (
                `Submit Order & Payment Receipt (${formatNaira(total)})`
              ) : receiptCheckStatus === 'rejected' ? (
                `Upload a Valid Bank Receipt to Continue`
              ) : (
                `Upload Receipt Image Above to Place Order`
              )}
            </button>
          </form>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-5">
            <div className="border border-white/10 bg-[#0B0C10] p-6 space-y-5 lg:sticky lg:top-[96px]">
              <h2 className="font-display text-2xl font-medium text-[#F5F3EE]">Order Summary</h2>
              <div className="space-y-4">
                {items.map((item) => (
                  <div
                    key={`${item.productId}-${item.color}`}
                    className="flex items-center gap-3.5 pb-4 border-b border-white/8"
                  >
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.name}
                      fallbackLabel={item.brandName}
                      className="w-16 h-16 object-cover border border-white/10 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-[#F5F3EE] truncate">{item.name}</p>
                      <p className="text-[11px] text-[#8E8C85]">
                        {item.tier === 'affordable' ? 'Affordable Edition · ' : 'Luxury Edition · '}
                        {item.color} · Qty {item.quantity}
                        {item.quantity > 1 && item.unitPrice > 0
                          ? ` (${formatNaira(item.unitPrice)} each)`
                          : ''}
                      </p>
                    </div>
                    <p className="font-mono-tabular text-xs text-[#E8CF87] shrink-0">
                      {formatNaira(item.unitPrice * item.quantity)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-[#ABA8A0]">
                  <span>Subtotal</span>
                  <span className="font-mono-tabular text-[#F5F3EE]">
                    {formatNaira(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[#ABA8A0] gap-3">
                  <span>
                    Delivery ({deliveryState})
                    {selectedShipping?.id !== 'private-pickup' && lowBudgetCount > 0 && deliveryFee > 0
                      ? ' · Flat fee'
                      : ''}
                  </span>
                  <span className="font-mono-tabular text-[#F5F3EE] shrink-0">
                    {deliveryFee > 0
                      ? formatNaira(deliveryFee)
                      : selectedShipping?.id === 'private-pickup'
                        ? '₦0 (Self pickup)'
                        : 'Confirmed on review'}
                  </span>
                </div>
                <div className="pt-3 border-t border-white/10 flex justify-between text-sm">
                  <span className="text-[#F5F3EE]">Total (NGN)</span>
                  <span className="font-mono-tabular text-base text-[#D4AF37]">
                    {formatNaira(total)}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-white/8 text-[11px] text-[#8E8C85] leading-relaxed">
                Receipt Status:{' '}
                <strong
                  className={
                    receiptCheckStatus === 'approved'
                      ? 'text-[#89D6A5]'
                      : receiptCheckStatus === 'rejected' || receiptCheckStatus === 'error'
                        ? 'text-[#F2A6A6]'
                        : 'text-[#E8CF87]'
                  }
                >
                  {receiptCheckStatus === 'approved'
                    ? `Ready for admin review${receiptDetectedBank ? ` (${receiptDetectedBank})` : ''} ✓`
                    : receiptCheckStatus === 'checking'
                      ? 'Checking bank receipt...'
                      : receiptCheckStatus === 'rejected'
                        ? 'Not a valid bank receipt — replace'
                        : receiptCheckStatus === 'error'
                          ? 'Verification failed — retry'
                          : 'Required — Upload in Step 2'}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
