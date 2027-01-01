import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { WebsiteSettings } from '../../../shared/types';
import { adminSaveSettings } from '../../lib/firestoreService';
import { parseReadableFirestoreError } from '../../lib/firebase';

interface AdminSettingsTabProps {
  settings: WebsiteSettings;
  onSaved: (next: WebsiteSettings) => void;
}

export function AdminSettingsTab({ settings, onSaved }: AdminSettingsTabProps) {
  const [draft, setDraft] = useState<WebsiteSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const nextSettings: WebsiteSettings = {
        ...draft,
        defaultCurrency: 'NGN',
        supportedCurrencies: ['NGN'],
      };
      await adminSaveSettings(nextSettings);
      onSaved(nextSettings);
      setFeedback({ type: 'ok', text: 'Website content and settings published.' });
    } catch (err) {
      setFeedback({ type: 'err', text: parseReadableFirestoreError(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      {feedback && (
        <div
          className={`p-3 text-xs border ${
            feedback.type === 'ok'
              ? 'border-[#4CA66E]/40 bg-[#4CA66E]/10 text-[#9BE0B5]'
              : 'border-[#C95C5C]/40 bg-[#C95C5C]/10 text-[#F2A6A6]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="p-6 border border-white/10 bg-[#0B0C10] space-y-4">
        <h3 className="font-display text-2xl text-[#F5F3EE]">Homepage &amp; Hero Content</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Hero Headline
            </label>
            <input
              value={draft.heroHeadline}
              onChange={(e) => setDraft({ ...draft, heroHeadline: e.target.value })}
              className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Brand Tagline
            </label>
            <input
              value={draft.tagline}
              onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
              className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Hero Supporting Text
            </label>
            <textarea
              rows={2}
              value={draft.heroSubtitle}
              onChange={(e) => setDraft({ ...draft, heroSubtitle: e.target.value })}
              className="w-full p-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Promotional / Announcement Banner
            </label>
            <input
              value={draft.promoBanner}
              onChange={(e) => setDraft({ ...draft, promoBanner: e.target.value })}
              className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
            />
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-[#ABA8A0]">
            <input
              type="checkbox"
              checked={draft.promoBannerEnabled}
              onChange={(e) => setDraft({ ...draft, promoBannerEnabled: e.target.checked })}
              className="accent-[#D4AF37]"
            />
            Display announcement banner
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-[#ABA8A0]">
            <input
              type="checkbox"
              checked={draft.introAnimationEnabled}
              onChange={(e) => setDraft({ ...draft, introAnimationEnabled: e.target.checked })}
              className="accent-[#D4AF37]"
            />
            Enable cinematic opening intro
          </label>
        </div>
      </div>

      <div className="p-6 border border-white/10 bg-[#0B0C10] space-y-4">
        <h3 className="font-display text-2xl text-[#F5F3EE]">Verified Contact Details</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Contact Email
            </label>
            <input
              type="email"
              value={draft.contactEmail}
              onChange={(e) => setDraft({ ...draft, contactEmail: e.target.value })}
              className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Phone Number
            </label>
            <input
              value={draft.contactPhone}
              onChange={(e) => setDraft({ ...draft, contactPhone: e.target.value })}
              placeholder="Leave blank if unpublished"
              className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              WhatsApp Number (international format)
            </label>
            <input
              value={draft.whatsappNumber}
              onChange={(e) => setDraft({ ...draft, whatsappNumber: e.target.value })}
              placeholder="e.g. +234..."
              className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Showroom / Office Location
            </label>
            <input
              value={draft.showroomLocation}
              onChange={(e) => setDraft({ ...draft, showroomLocation: e.target.value })}
              className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Business Hours
            </label>
            <input
              value={draft.businessHours}
              onChange={(e) => setDraft({ ...draft, businessHours: e.target.value })}
              className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
            />
          </div>
        </div>
      </div>

      <div className="p-6 border border-white/10 bg-[#0B0C10] space-y-4">
        <h3 className="font-display text-2xl text-[#F5F3EE]">Currency, Delivery &amp; Policies</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="sm:col-span-2 p-4 border border-[#D4AF37]/30 bg-[#D4AF37]/6">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#D4AF37]">
              Store Currency &amp; Region
            </p>
            <p className="mt-1 text-xs text-[#F5F3EE]">
              Locked to <strong>Nigerian Naira (₦ / NGN)</strong> — serving customers across
              Nigeria only.
            </p>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Delivery Information
            </label>
            <textarea
              rows={2}
              value={draft.deliveryInfo}
              onChange={(e) => setDraft({ ...draft, deliveryInfo: e.target.value })}
              className="w-full p-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Checkout Payment Phase Notice
            </label>
            <textarea
              rows={2}
              value={draft.paymentNotice}
              onChange={(e) => setDraft({ ...draft, paymentNotice: e.target.value })}
              className="w-full p-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Privacy Notice
            </label>
            <textarea
              rows={3}
              value={draft.privacyNotice}
              onChange={(e) => setDraft({ ...draft, privacyNotice: e.target.value })}
              className="w-full p-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
            />
          </div>
        </div>
      </div>

      <div className="p-6 border border-[#D4AF37]/30 bg-[#0B0C10] space-y-4">
        <div>
          <h3 className="font-display text-2xl text-[#F5F3EE]">Nigerian Bank Transfer Settings</h3>
          <p className="text-xs text-[#8E8C85] mt-1">
            Only check &ldquo;Verified Bank Name&rdquo; after confirming your exact bank name.
            Customers see a pending-confirmation notice until you verify it here.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="flex items-center gap-2 cursor-pointer text-[#F5F3EE]">
            <input
              type="checkbox"
              checked={draft.bankTransferEnabled !== false}
              onChange={(e) => setDraft({ ...draft, bankTransferEnabled: e.target.checked })}
              className="accent-[#D4AF37]"
            />
            Enable Bank Transfer at Checkout
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-[#F5F3EE]">
            <input
              type="checkbox"
              checked={draft.evidenceUploadEnabled !== false}
              onChange={(e) => setDraft({ ...draft, evidenceUploadEnabled: e.target.checked })}
              className="accent-[#D4AF37]"
            />
            Allow Optional Receipt Upload
          </label>
          <div>
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Account Number
            </label>
            <input
              value={draft.bankAccountNumber ?? '1631801080'}
              onChange={(e) => setDraft({ ...draft, bankAccountNumber: e.target.value })}
              className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#E8CF87] font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Account Name
            </label>
            <input
              value={draft.bankAccountName ?? 'CHIEMELIE VICTORY MBANUGO'}
              onChange={(e) => setDraft({ ...draft, bankAccountName: e.target.value })}
              className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Bank Name
            </label>
            <input
              value={draft.bankName ?? 'Access Bank'}
              onChange={(e) => setDraft({ ...draft, bankName: e.target.value })}
              placeholder="Access Bank"
              className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
            />
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-[#E8CF87] self-end h-10">
            <input
              type="checkbox"
              checked={draft.bankNameVerified !== false}
              onChange={(e) => setDraft({ ...draft, bankNameVerified: e.target.checked })}
              className="accent-[#D4AF37]"
            />
            Verified bank name — safe to display to customers
          </label>
          <div className="sm:col-span-2">
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Payment Instructions Shown After Order Submission
            </label>
            <textarea
              rows={2}
              value={draft.paymentInstructions ?? ''}
              onChange={(e) => setDraft({ ...draft, paymentInstructions: e.target.value })}
              placeholder="Use your Order Reference as the transfer narration..."
              className="w-full p-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="h-12 px-8 bg-[#D4AF37] text-[#070709] text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#E8CF87] flex items-center gap-2 cursor-pointer"
      >
        {saving && <Loader2 className="w-4 h-4 animate-spin" />}
        Publish Changes
      </button>
    </form>
  );
}
