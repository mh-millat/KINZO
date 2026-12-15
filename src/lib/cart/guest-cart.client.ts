"use client";

export type GuestCartItem = {
  _id: string;
  productId: string;
  categoryId?: string;
  variantId?: string;
  quantity: number;
  unitPriceMinor: number;
  productNameSnapshot: string;
  imageSnapshot?: string | null;
  availableQty: number;
};

const STORAGE_KEY = "kinzo_guest_cart";

function buildGuestItemId(productId: string, variantId?: string) {
  return variantId ? `guest:${productId}:${variantId}` : `guest:${productId}`;
}

export function readGuestCartItems(): GuestCartItem[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item): item is GuestCartItem =>
        Boolean(item) &&
        typeof item._id === "string" &&
        typeof item.productId === "string" &&
        Number.isSafeInteger(item.quantity) &&
        item.quantity > 0 &&
        Number.isSafeInteger(item.unitPriceMinor) &&
        item.unitPriceMinor >= 0 &&
        typeof item.productNameSnapshot === "string" &&
        Number.isSafeInteger(item.availableQty) &&
        item.availableQty >= 0,
    );
  } catch {
    return [];
  }
}

export function writeGuestCartItems(items: GuestCartItem[]) {
  if (typeof window === "undefined") return;

  try {
    if (items.length === 0) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

export function addGuestCartItem(input: {
  productId: string;
  categoryId?: string;
  variantId?: string;
  quantity: number;
  unitPriceMinor: number;
  productNameSnapshot: string;
  imageSnapshot?: string | null;
  availableQty: number;
}): GuestCartItem[] {
  const items = readGuestCartItems();
  const id = buildGuestItemId(input.productId, input.variantId);
  const existingIndex = items.findIndex((item) => item._id === id);

  if (existingIndex >= 0) {
    const existing = items[existingIndex];
    const nextQty = Math.min(
      Math.max(1, existing.quantity + input.quantity),
      Math.max(1, input.availableQty),
    );
    items[existingIndex] = {
      ...existing,
      categoryId: input.categoryId ?? existing.categoryId,
      quantity: nextQty,
      unitPriceMinor: input.unitPriceMinor,
      productNameSnapshot: input.productNameSnapshot,
      imageSnapshot: input.imageSnapshot ?? null,
      availableQty: input.availableQty,
    };
  } else {
    items.push({
      _id: id,
      productId: input.productId,
      ...(input.categoryId ? { categoryId: input.categoryId } : {}),
      ...(input.variantId ? { variantId: input.variantId } : {}),
      quantity: Math.min(Math.max(1, input.quantity), Math.max(1, input.availableQty)),
      unitPriceMinor: input.unitPriceMinor,
      productNameSnapshot: input.productNameSnapshot,
      imageSnapshot: input.imageSnapshot ?? null,
      availableQty: input.availableQty,
    });
  }

  writeGuestCartItems(items);
  return items;
}

export function updateGuestCartItemQuantity(itemId: string, quantity: number): GuestCartItem[] {
  const items = readGuestCartItems().map((item) => {
    if (item._id !== itemId) return item;
    return {
      ...item,
      quantity: Math.min(Math.max(1, quantity), Math.max(1, item.availableQty)),
    };
  });

  writeGuestCartItems(items);
  return items;
}

export function removeGuestCartItem(itemId: string): GuestCartItem[] {
  const items = readGuestCartItems().filter((item) => item._id !== itemId);
  writeGuestCartItems(items);
  return items;
}

export function clearGuestCartItems() {
  writeGuestCartItems([]);
}
