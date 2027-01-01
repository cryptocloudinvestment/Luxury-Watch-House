import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { CartItem } from '../../shared/types';
import {
  computeLowBudgetDeliveryFee,
  LOW_BUDGET_DELIVERY_FEE_NGN,
} from '../../shared/affordablePricing';
import { formatNaira } from '../lib/format';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (productId: string, color: string, quantity: number) => void;
  onRemoveItem: (productId: string, color: string) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const { fee: lowBudgetDeliveryFee, lowBudgetCount } = computeLowBudgetDeliveryFee(items);
  const estimatedTotal = subtotal + lowBudgetDeliveryFee;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Shopping bag"
            className="fixed top-0 right-0 bottom-0 z-[75] w-full max-w-md bg-[#0A0B0F] border-l border-white/12 flex flex-col"
          >
            <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-4 h-4 text-[#D4AF37]" />
                <h2 className="font-display text-2xl font-medium text-[#F5F3EE]">Shopping Bag</h2>
              </div>
              <button
                type="button"
                aria-label="Close shopping bag"
                onClick={onClose}
                className="w-9 h-9 flex items-center justify-center text-[#ABA8A0] hover:text-[#F5F3EE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <ShoppingBag className="w-10 h-10 text-[#D4AF37]/35 stroke-[1.2] mb-4" />
                  <p className="font-display text-2xl text-[#F5F3EE]">Your bag is empty</p>
                  <p className="mt-2 text-xs text-[#8E8C85] max-w-xs leading-relaxed">
                    Browse our Naira watch collection and add items to order—no account needed.
                  </p>
                </div>
              ) : (
                items.map((item) => (
                  <div
                    key={`${item.productId}-${item.color}`}
                    className="flex gap-4 pb-5 border-b border-white/8"
                  >
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.name}
                      fallbackLabel={item.brandName}
                      className="w-20 h-20 object-cover border border-white/10 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] tracking-[0.12em] uppercase text-[#8E8C85] truncate">
                        {item.brandName}
                      </p>
                      <p className="font-display text-lg text-[#F5F3EE] leading-snug truncate">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[#9C9A93] mt-0.5">
                        {item.tier === 'affordable' ? 'Affordable Edition · ' : 'Luxury Edition · '}
                        {item.color}
                      </p>
                      <p className="font-mono-tabular text-xs text-[#E8CF87] mt-1.5">
                        {item.unitPrice > 0
                          ? formatNaira(item.unitPrice * item.quantity)
                          : 'Price on review'}
                        {item.unitPrice > 0 && item.quantity > 1 && (
                          <span className="ml-1.5 text-[11px] text-[#8E8C85]">
                            ({formatNaira(item.unitPrice)} × {item.quantity})
                          </span>
                        )}
                      </p>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center border border-white/12">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => onUpdateQuantity(item.productId, item.color, item.quantity - 1)}
                            className="w-7 h-7 flex items-center justify-center text-[#ABA8A0] hover:text-[#F5F3EE] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-7 text-center font-mono-tabular text-xs text-[#F5F3EE]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() =>
                              onUpdateQuantity(
                                item.productId,
                                item.color,
                                Math.min(item.maxStock || 20, item.quantity + 1),
                              )
                            }
                            className="w-7 h-7 flex items-center justify-center text-[#ABA8A0] hover:text-[#F5F3EE] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          aria-label="Remove item"
                          onClick={() => onRemoveItem(item.productId, item.color)}
                          className="text-[#8E8C85] hover:text-[#E88B8B] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {items.length > 0 && (
              <div className="px-6 py-5 border-t border-white/10 bg-[#08090C] space-y-4">
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs tracking-[0.12em] uppercase text-[#ABA8A0]">
                      Subtotal (NGN)
                    </span>
                    <span className="font-mono-tabular text-base text-[#F5F3EE]">
                      {formatNaira(subtotal)}
                    </span>
                  </div>
                  {lowBudgetCount > 0 && (
                    <>
                      <div className="flex items-baseline justify-between text-xs text-[#ABA8A0]">
                        <span>Delivery Fee (Flat)</span>
                        <span className="font-mono-tabular text-[#E8CF87]">
                          {formatNaira(lowBudgetDeliveryFee)}
                        </span>
                      </div>
                      <div className="pt-2 border-t border-white/10 flex items-baseline justify-between">
                        <span className="text-xs tracking-[0.12em] uppercase text-[#F5F3EE]">
                          Estimated Total
                        </span>
                        <span className="font-mono-tabular text-xl text-[#E8CF87]">
                          {formatNaira(estimatedTotal)}
                        </span>
                      </div>
                    </>
                  )}
                </div>
                <p className="text-[11px] text-[#8E8C85] leading-relaxed">
                  {lowBudgetCount > 0
                    ? `Includes a flat ${formatNaira(LOW_BUDGET_DELIVERY_FEE_NGN)} delivery fee regardless of how many low-budget watches you order. Submit your order with transfer receipt for verification.`
                    : 'No online charge yet. Submit your order as Pending Review for confirmation and delivery across Nigeria.'}
                </p>
                <button
                  type="button"
                  onClick={onProceedToCheckout}
                  className="w-full h-12 bg-[#D4AF37] text-[#070709] text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#E8CF87] transition-colors cursor-pointer"
                >
                  Proceed to Checkout (₦)
                </button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
