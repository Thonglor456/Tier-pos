// โปรครบรอบ 1 ปี: 11 ธ.ค. 2026 ทุกสาขา หน้าร้าน — ซื้ออะไรก็ได้ 2 แก้ว แถมชา 1 แก้ว (ทุก 3 แก้ว ชาที่ถูกสุดฟรี 1)
export const ANNIVERSARY_PROMO = {
  label: "ครบรอบ 1 ปี ซื้อ 2 แถมชา 1",
  date: "2026-12-11",
  channels: ["walkin"],
  teaCategoryName: "ชา",
};

export type PromoLine = { itemId: number; quantity: number; totalPrice: number };
export type PromoItemInfo = { id: number; categoryId: number; cupsPerServing?: number | null };

function bangkokDate(now: Date) {
  return new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
}

export function computeAnniversaryPromo(opts: {
  cart: PromoLine[];
  items: PromoItemInfo[];
  teaCategoryIds: number[];
  channelSlug: string;
  now?: Date;
}): { freeCups: number; discount: number } {
  const none = { freeCups: 0, discount: 0 };
  if (bangkokDate(opts.now ?? new Date()) !== ANNIVERSARY_PROMO.date) return none;
  if (!ANNIVERSARY_PROMO.channels.includes(opts.channelSlug)) return none;

  const info = new Map(opts.items.map((i) => [i.id, i]));
  let totalCups = 0;
  const teaUnitPrices: number[] = [];
  for (const line of opts.cart) {
    const item = info.get(line.itemId);
    const cups = item?.cupsPerServing ?? 1;
    totalCups += line.quantity * cups;
    if (item && cups === 1 && opts.teaCategoryIds.includes(item.categoryId) && line.quantity > 0) {
      const unit = line.totalPrice / line.quantity;
      for (let i = 0; i < line.quantity; i++) teaUnitPrices.push(unit);
    }
  }
  const freeCups = Math.min(Math.floor(totalCups / 3), teaUnitPrices.length);
  if (freeCups === 0) return none;
  teaUnitPrices.sort((a, b) => a - b);
  const discount = teaUnitPrices.slice(0, freeCups).reduce((s, p) => s + p, 0);
  return { freeCups, discount: Math.round(discount * 100) / 100 };
}
