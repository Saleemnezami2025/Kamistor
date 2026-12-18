import { cart as cartApi } from "@/api/apiClient";

// The bag of a shopper who isn't signed in lives in this browser (localStorage "guestCart").
// It can go stale — products get deleted or hidden — so it's checked with the server before it's
// counted or shown, and moved into the shopper's account when they sign in.

const KEY = "guestCart";

export const readGuestCart = () => {
  try {
    const items = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
};

export const writeGuestCart = (items) => {
  if (items.length) localStorage.setItem(KEY, JSON.stringify(items));
  else localStorage.removeItem(KEY);
};

export const countItems = (items) => items.reduce((sum, i) => sum + (Math.max(0, Math.floor(Number(i.quantity))) || 0), 0);

// Keep only items that can still be bought; returns { items, removed }
export async function validateGuestCart() {
  const items = readGuestCart();
  if (!items.length) return { items: [], removed: 0 };
  try {
    const result = await cartApi.validate(items);
    writeGuestCart(result.items);
    return result;
  } catch {
    // Server unreachable: show what we have rather than nothing
    return { items, removed: 0 };
  }
}

// After signing in: move the browser bag into the account, then forget it here
export async function mergeGuestCartIntoAccount() {
  const { items } = await validateGuestCart();
  if (!items.length) return 0;
  let moved = 0;
  for (const i of items) {
    try {
      await cartApi.add({ product_id: i.product_id, quantity: i.quantity, size: i.size, color: i.color });
      moved += 1;
    } catch {
      // a product that just became unavailable is skipped
    }
  }
  writeGuestCart([]);
  return moved;
}
