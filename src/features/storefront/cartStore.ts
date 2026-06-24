/**
 * A single-store shopping cart (one store at a time — adding a product from a
 * different store replaces the cart). Ephemeral, not persisted.
 */
import { create } from 'zustand';
import type { Listing } from '@/types';

export interface CartLine {
  listing: Listing;
  qty: number;
}

interface CartState {
  clinicId: string | null;
  lines: Record<string, CartLine>;
  add: (listing: Listing) => void;
  /** Set an absolute quantity for a listing (used by the product detail screen). */
  setLine: (listing: Listing, qty: number) => void;
  setQty: (listingId: string, qty: number) => void;
  remove: (listingId: string) => void;
  clear: () => void;
}

export const useCartStore = create<CartState>((set, get) => ({
  clinicId: null,
  lines: {},
  add: (listing) =>
    set((s) => {
      const lines = listing.clinicId === s.clinicId ? { ...s.lines } : {};
      const existing = lines[listing.id];
      lines[listing.id] = { listing, qty: (existing?.qty ?? 0) + 1 };
      return { clinicId: listing.clinicId, lines };
    }),
  setLine: (listing, qty) =>
    set((s) => {
      const lines = listing.clinicId === s.clinicId ? { ...s.lines } : {};
      if (qty <= 0) delete lines[listing.id];
      else lines[listing.id] = { listing, qty };
      return { lines, clinicId: Object.keys(lines).length ? listing.clinicId : null };
    }),
  setQty: (id, qty) =>
    set((s) => {
      const lines = { ...s.lines };
      if (qty <= 0) delete lines[id];
      else if (lines[id]) lines[id] = { ...lines[id], qty };
      return { lines, clinicId: Object.keys(lines).length ? s.clinicId : null };
    }),
  remove: (id) => get().setQty(id, 0),
  clear: () => set({ clinicId: null, lines: {} }),
}));

export const cartCount = (s: CartState): number =>
  Object.values(s.lines).reduce((n, l) => n + l.qty, 0);
export const cartTotal = (s: CartState): number =>
  Object.values(s.lines).reduce((n, l) => n + l.listing.priceCents * l.qty, 0);
