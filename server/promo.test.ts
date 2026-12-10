import { describe, expect, it } from "vitest";
import { computeAnniversaryPromo } from "@shared/promo";

const DAY = new Date("2026-12-11T05:00:00Z");
const items = [
  { id: 1, categoryId: 10, cupsPerServing: 1 }, // กาแฟ
  { id: 2, categoryId: 20, cupsPerServing: 1 }, // ชาไทย
  { id: 3, categoryId: 20, cupsPerServing: 1 }, // ชาเขียว
  { id: 4, categoryId: 10, cupsPerServing: 2 }, // เซ็ต 2 แก้ว
];
const run = (cart: { itemId: number; quantity: number; totalPrice: number }[], extra: Partial<{ channelSlug: string; now: Date }> = {}) =>
  computeAnniversaryPromo({ cart, items, teaCategoryIds: [20], channelSlug: "walkin", now: DAY, ...extra });

describe("anniversary buy 2 get 1 tea", () => {
  it("2 coffees + 1 tea: tea is free", () => {
    expect(run([{ itemId: 1, quantity: 2, totalPrice: 120 }, { itemId: 2, quantity: 1, totalPrice: 50 }])).toEqual({ freeCups: 1, discount: 50 });
  });
  it("3 coffees, no tea: nothing free", () => {
    expect(run([{ itemId: 1, quantity: 3, totalPrice: 180 }]).freeCups).toBe(0);
  });
  it("frees the cheapest tea, one per 3 cups", () => {
    const r = run([{ itemId: 2, quantity: 3, totalPrice: 150 }, { itemId: 3, quantity: 3, totalPrice: 165 }]);
    expect(r).toEqual({ freeCups: 2, discount: 100 });
  });
  it("counts set menus as their cup count", () => {
    expect(run([{ itemId: 4, quantity: 1, totalPrice: 90 }, { itemId: 2, quantity: 1, totalPrice: 50 }]).discount).toBe(50);
  });
  it("only on 11 Dec (Bangkok time) and only walk-in", () => {
    const cart = [{ itemId: 1, quantity: 2, totalPrice: 120 }, { itemId: 2, quantity: 1, totalPrice: 50 }];
    expect(run(cart, { now: new Date("2026-12-10T16:59:00Z") }).freeCups).toBe(0);
    expect(run(cart, { now: new Date("2026-12-10T17:00:00Z") }).freeCups).toBe(1);
    expect(run(cart, { now: new Date("2026-12-11T17:00:00Z") }).freeCups).toBe(0);
    expect(run(cart, { channelSlug: "grab" }).freeCups).toBe(0);
  });
});
