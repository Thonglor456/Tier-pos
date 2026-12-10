import { useState, useCallback } from "react";
import { X, Banknote, Smartphone, Heart, Delete, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import type { CartItem, PaymentMethod } from "@/types/pos";

interface Props {
  cart: CartItem[];
  channelSlug: string;
  total: number;
  promo?: { label: string; amount: number };
  discountAmount?: number;
  staffId?: number;
  branchId?: number;
  onSuccess: () => void;
  onClose: () => void;
}

const QUICK_AMOUNTS = [20, 50, 100, 500, 1000];
const DISCOUNT_PRESETS = [10, 20, 30, 50, 100];

export default function PaymentModal({ cart, channelSlug, total: grossTotal, promo, discountAmount: externalDiscount = 0, staffId, branchId, onSuccess, onClose }: Props) {
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [cashInput, setCashInput] = useState("");
  const [transferConfirmed, setTransferConfirmed] = useState(false);
  const [thaiConfirmed, setThaiConfirmed] = useState(false);
  const [discountInput, setDiscountInput] = useState(externalDiscount > 0 ? String(externalDiscount) : "");
  const [showDiscount, setShowDiscount] = useState(externalDiscount > 0);

  const { data: settings } = trpc.settings.get.useQuery();

  const promoAmount = Math.min(promo?.amount ?? 0, grossTotal);
  const total = grossTotal - promoAmount;

  const discountAmount = Math.min(parseFloat(discountInput) || 0, total);
  const finalTotal = Math.max(0, total - discountAmount);
  const cashReceived = cashInput ? parseFloat(cashInput) : 0;
  const change = method === "cash" ? Math.max(0, cashReceived - finalTotal) : 0;
  const canPay =
    (method === "cash" && cashReceived >= finalTotal) ||
    (method === "transfer" && transferConfirmed) ||
    (method === "thai_chuay_thai" && thaiConfirmed);

  const createOrder = trpc.orders.create.useMutation({
    onSuccess: () => { toast.success("บันทึกออเดอร์สำเร็จ"); onSuccess(); },
    onError: (e) => toast.error(e.message),
  });

  const handleNumpad = useCallback((val: string) => {
    if (val === "DEL") { setCashInput((p) => p.slice(0, -1)); return; }
    if (val === "." && cashInput.includes(".")) return;
    if (cashInput.length >= 7) return;
    setCashInput((p) => p + val);
  }, [cashInput]);

  const handlePay = useCallback(() => {
    if (method === "cash" && cashReceived < finalTotal) {
      toast.error("จำนวนเงินที่รับไม่พอกับยอดที่ต้องชำระ");
      return;
    }
      createOrder.mutate({
      salesChannel: channelSlug,
      paymentMethod: method,
      totalAmount: finalTotal,
      discountAmount: discountAmount + promoAmount > 0 ? discountAmount + promoAmount : undefined,

      cashReceived: method === "cash" ? cashReceived : undefined,
      changeAmount: method === "cash" ? change : undefined,
      staffId,
      branchId,
      items: cart.map((item) => ({
        itemId: item.itemId,
        variantId: item.variantId,
        itemName: item.itemName,
        variantName: item.variantName,
        quantity: item.quantity,
        basePrice: item.basePrice,
        modifiersPrice: item.modifiersPrice,
        totalPrice: item.totalPrice,
        modifiers: item.modifiers,
      })),
    });
  }, [createOrder, channelSlug, method, finalTotal, discountAmount, promoAmount, cashReceived, change, cart, staffId]);

  const METHODS: Array<{ id: PaymentMethod; label: string; icon: React.ReactNode }> = [
    { id: "cash", label: "เงินสด", icon: <Banknote className="w-5 h-5" /> },
    { id: "transfer", label: "โอนธนาคาร", icon: <Smartphone className="w-5 h-5" /> },
    { id: "thai_chuay_thai", label: "ไทยช่วยไทย", icon: <Heart className="w-5 h-5" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4" style={{ background: "rgba(0,0,0,0.6)" }}>
      <div className="bg-card sm:rounded-2xl rounded-t-2xl shadow-2xl w-full sm:max-w-lg flex flex-col overflow-hidden" style={{ maxHeight: "96dvh" }}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-lg font-semibold text-foreground" style={{ fontFamily: "'Playfair Display', serif" }}>ชำระเงิน</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-muted transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Order Summary */}
          <div className="bg-muted rounded-xl p-4 space-y-2">
            {cart.map((item) => (
              <div key={item.cartId} className="flex justify-between text-sm">
                <span className="text-foreground">{item.itemName} × {item.quantity}</span>
                <span className="font-medium text-foreground">฿{item.totalPrice.toLocaleString()}</span>
              </div>
            ))}

            {promo && promoAmount > 0 && (
              <div className="flex justify-between text-sm text-emerald-500 font-medium">
                <span>{promo.label}</span>
                <span>-฿{promoAmount.toLocaleString()}</span>
              </div>
            )}

            {/* Discount row */}
            {!showDiscount ? (
              <button
                onClick={() => setShowDiscount(true)}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors pt-1"
              >
                <Tag className="w-3.5 h-3.5" />
                <span>เพิ่มส่วนลด</span>
              </button>
            ) : (
              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-2">
                  <Tag className="w-3.5 h-3.5 text-primary shrink-0" />
                  <input
                    type="number"
                    min="0"
                    max={String(total)}
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    placeholder="ระบุส่วนลด (บาท)"
                    className="flex-1 px-2 py-1.5 text-sm rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    autoFocus
                  />
                  <button onClick={() => { setShowDiscount(false); setDiscountInput(""); }} className="text-muted-foreground hover:text-destructive transition-colors">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {DISCOUNT_PRESETS.map((p) => (
                    <button
                      key={p}
                      onClick={() => setDiscountInput(String(p))}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-background border border-border hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors"
                    >
                      ฿{p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {discountAmount > 0 && (
              <div className="flex justify-between text-sm text-emerald-500 font-medium">
                <span>ส่วนลด</span>
                <span>-฿{discountAmount.toLocaleString()}</span>
              </div>
            )}
            <div className="border-t border-border pt-2 flex justify-between font-bold">
              <span className="text-foreground">ยอดสุทธิ</span>
              <span className="text-xl" style={{ fontFamily: "'Playfair Display', serif" }}>฿{finalTotal.toLocaleString()}</span>
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <p className="text-sm font-semibold text-foreground mb-2">วิธีชำระเงิน</p>
            <div className="grid grid-cols-3 gap-2">
              {METHODS.map(({ id, label, icon }) => (
                <button
                  key={id}
                  onClick={() => { setMethod(id); setTransferConfirmed(false); setThaiConfirmed(false); }}
                  className={`flex flex-col items-center gap-1.5 px-3 py-3 rounded-xl border-2 transition-all duration-150 ${
                    method === id ? "border-primary bg-primary/10" : "border-border hover:border-primary/40"
                  }`}
                >
                  <span className={method === id ? "text-primary" : "text-muted-foreground"}>{icon}</span>
                  <span className={`font-medium text-xs ${method === id ? "text-primary" : "text-foreground"}`}>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Cash Numpad */}
          {method === "cash" && (
            <div>
              <div className="bg-muted rounded-xl px-4 py-3 mb-3">
                <p className="text-xs text-muted-foreground mb-1">รับเงิน</p>
                <p className="text-3xl font-bold text-foreground text-right" style={{ fontFamily: "'Playfair Display', serif" }}>
                  ฿{cashInput || "0"}
                </p>
                {cashReceived >= finalTotal && (
                  <p className="text-right text-sm text-green-700 font-medium mt-1">เงินทอน ฿{change.toLocaleString()}</p>
                )}
              </div>
              <div className="flex gap-2 mb-3 flex-wrap">
                {QUICK_AMOUNTS.map((amt) => (
                  <button key={amt} onClick={() => setCashInput(String(amt))} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium text-foreground hover:bg-secondary transition-colors">฿{amt}</button>
                ))}
                <button onClick={() => setCashInput(String(finalTotal))} className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors" style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>พอดี</button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {["7","8","9","4","5","6","1","2","3",".","0","DEL"].map((k) => (
                  <button key={k} onClick={() => handleNumpad(k)} className="numpad-btn">
                    {k === "DEL" ? <Delete className="w-5 h-5" /> : k}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Transfer / QR */}
          {method === "transfer" && (
            <div className="space-y-4">
              <div className="bg-muted rounded-xl p-6 text-center space-y-3">
                {settings?.promptpayQrUrl ? (
                  <img src={settings.promptpayQrUrl} alt="QR PromptPay" className="w-48 h-48 object-contain mx-auto rounded-lg" />
                ) : (
                  <div className="w-48 h-48 mx-auto bg-white rounded-lg flex items-center justify-center border border-border">
                    <div className="text-center">
                      <Smartphone className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                      <p className="text-xs text-muted-foreground">ยังไม่ได้ตั้งค่า QR</p>
                      <p className="text-xs text-muted-foreground">ไปที่ ตั้งค่า → ข้อมูลร้าน</p>
                    </div>
                  </div>
                )}
                <p className="text-2xl font-bold text-foreground" style={{ fontFamily: "'Playfair Display', serif" }}>฿{finalTotal.toLocaleString()}</p>
              </div>
              <button
                onClick={() => setTransferConfirmed((v) => !v)}
                className={`w-full py-3 rounded-xl border-2 font-medium text-sm transition-all ${
                  transferConfirmed ? "border-green-500 bg-green-50 text-green-700" : "border-border text-foreground hover:border-primary/40"
                }`}
              >
                {transferConfirmed ? "✓ ยืนยันรับเงินโอนแล้ว" : "กดยืนยันเมื่อได้รับเงินโอนแล้ว"}
              </button>
            </div>
          )}

          {/* Thai Chuay Thai */}
          {method === "thai_chuay_thai" && (
            <div className="space-y-4">
              <div className="bg-muted rounded-xl p-6 text-center space-y-2">
                <Heart className="w-12 h-12 mx-auto text-red-500" />
                <p className="font-semibold text-foreground">ไทยช่วยไทย</p>
                <p className="text-sm text-muted-foreground">ลูกค้าชำระผ่านแอปโครงการของรัฐ</p>
                <p className="text-2xl font-bold text-foreground" style={{ fontFamily: "'Playfair Display', serif" }}>฿{finalTotal.toLocaleString()}</p>
              </div>
              <button
                onClick={() => setThaiConfirmed((v) => !v)}
                className={`w-full py-3 rounded-xl border-2 font-medium text-sm transition-all ${
                  thaiConfirmed ? "border-green-500 bg-green-50 text-green-700" : "border-border text-foreground hover:border-primary/40"
                }`}
              >
                {thaiConfirmed ? "✓ ยืนยันทำรายการผ่านแอปแล้ว" : "กดยืนยันเมื่อลูกค้าทำรายการในแอปแล้ว"}
              </button>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-border">
          <Button
            onClick={handlePay}
            disabled={!canPay || createOrder.isPending}
            className="w-full h-12 text-base font-semibold rounded-xl"
            style={canPay ? { background: "var(--primary)", color: "var(--primary-foreground)" } : {}}
          >
            {createOrder.isPending ? "กำลังบันทึก..." : "ยืนยันการชำระเงิน"}
          </Button>
        </div>
      </div>
    </div>
  );
}
