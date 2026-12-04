"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Product } from "@/lib/products";
import { getSupabase } from "@/lib/supabase";

type CartLine = { product: Product; quantity: number; size: string; color: string };
type StoreContextValue = {
  cart: CartLine[];
  wishlist: string[];
  wishlistLoading: boolean;
  wishlistError: string;
  count: number;
  addToCart: (product: Product, size?: string, color?: string) => void;
  changeQuantity: (id: string, size: string, color: string, quantity: number) => void;
  removeFromCart: (id: string, size: string, color: string) => void;
  toggleWishlist: (id: string) => Promise<void>;
  clearWishlistError: () => void;
};
const StoreContext = createContext<StoreContextValue | null>(null);

function readGuestWishlist() {
  try {
    const saved = localStorage.getItem("richlook-wishlist");
    const parsed: unknown = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch (error) {
    console.error("Could not restore the saved wishlist.", error);
    return [];
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [restored, setRestored] = useState(false);
  const [wishlistUserId, setWishlistUserId] = useState<string | null>(null);
  const [wishlistLoading, setWishlistLoading] = useState(true);
  const [wishlistError, setWishlistError] = useState("");
  const lastAuthUser = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    try {
      const savedCart = localStorage.getItem("richlook-cart");
      if (savedCart) setCart(JSON.parse(savedCart) as CartLine[]);
      setWishlist(readGuestWishlist());
    } catch (error) {
      console.error("Could not restore saved shopping data.", error);
    } finally {
      setRestored(true);
    }
  }, []);

  useEffect(() => {
    if (!restored) return;
    localStorage.setItem("richlook-cart", JSON.stringify(cart));
  }, [cart, restored]);

  useEffect(() => {
    if (!restored) return;
    localStorage.setItem("richlook-wishlist", JSON.stringify(wishlist));
  }, [wishlist, restored]);

  useEffect(() => {
    if (!restored) return;
    const supabase = getSupabase();
    if (!supabase) {
      setWishlistLoading(false);
      return;
    }
    let active = true;
    let generation = 0;
    const syncWishlist = async (userId: string | null) => {
      if (lastAuthUser.current === userId) return;
      lastAuthUser.current = userId;
      const syncGeneration = ++generation;
      setWishlistError("");
      setWishlistUserId(null);
      if (!userId) {
        setWishlistLoading(false);
        return;
      }

      setWishlistLoading(true);
      try {
        const { data, error } = await supabase.from("wishlists").select("product_id").eq("user_id", userId);
        if (error) throw error;
        const savedIds = (data ?? []).map(item => item.product_id);
        const savedSet = new Set(savedIds);
        const guestIds = readGuestWishlist();
        const newRows = guestIds.filter(id => !savedSet.has(id)).map(product_id => ({ user_id: userId, product_id }));
        if (newRows.length) {
          const { error: saveError } = await supabase.from("wishlists").upsert(newRows, { onConflict: "user_id,product_id" });
          if (saveError) throw saveError;
        }
        if (active && generation === syncGeneration) {
          setWishlistUserId(userId);
          setWishlist(Array.from(new Set([...savedIds, ...guestIds])));
        }
      } catch (reason) {
        if (active && generation === syncGeneration) {
          setWishlistUserId(userId);
          setWishlistError(reason instanceof Error ? `Could not sync your account wishlist: ${reason.message}` : "Could not sync your account wishlist.");
        }
      } finally {
        if (active && generation === syncGeneration) setWishlistLoading(false);
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const userId = session?.user.id ?? null;
      if (lastAuthUser.current !== userId) {
        window.setTimeout(() => { if (active) void syncWishlist(userId); }, 0);
      }
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setWishlistError(`Could not check your account wishlist: ${error.message}`);
        setWishlistLoading(false);
      } else {
        void syncWishlist(data.session?.user.id ?? null);
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [restored]);

  useEffect(() => {
    const clearCart = () => setCart([]);
    window.addEventListener("richlook:cart-clear", clearCart);
    return () => window.removeEventListener("richlook:cart-clear", clearCart);
  }, []);

  const value = useMemo<StoreContextValue>(() => ({
    cart,
    wishlist,
    wishlistLoading,
    wishlistError,
    count: cart.reduce((total, item) => total + item.quantity, 0),
    addToCart: (product, size = product.sizes[0] ?? "One size", color = product.colors[0] ?? "Default") =>
      setCart(current => {
        const found = current.find(line => line.product.id === product.id && line.size === size && line.color === color);
        return found
          ? current.map(line => line === found ? { ...line, product, quantity: Math.min(line.quantity + 1, product.stock, 99) } : line)
          : [...current, { product, size, color, quantity: 1 }];
      }),
    changeQuantity: (id, size, color, quantity) =>
      setCart(current => current.map(line => line.product.id === id && line.size === size && line.color === color
        ? { ...line, quantity: Math.max(1, Math.min(quantity, line.product.stock, 99)) } : line)),
    removeFromCart: (id, size, color) =>
      setCart(current => current.filter(line => !(line.product.id === id && line.size === size && line.color === color))),
    toggleWishlist: async id => {
      const remove = wishlist.includes(id);
      const previous = wishlist;
      const next = remove ? wishlist.filter(item => item !== id) : [...wishlist, id];
      setWishlist(next);
      setWishlistError("");
      if (!wishlistUserId) return;
      const supabase = getSupabase();
      if (!supabase) {
        setWishlist(previous);
        setWishlistError("Wishlist changes could not be saved because Supabase is not configured.");
        return;
      }
      try {
        const result = remove
          ? await supabase.from("wishlists").delete().eq("user_id", wishlistUserId).eq("product_id", id)
          : await supabase.from("wishlists").upsert({ user_id: wishlistUserId, product_id: id }, { onConflict: "user_id,product_id" });
        if (result.error) throw result.error;
      } catch (reason) {
        setWishlist(previous);
        setWishlistError(`Could not save your wishlist change: ${reason instanceof Error ? reason.message : "Please try again."}`);
      }
    },
    clearWishlistError: () => setWishlistError("")
  }), [cart, wishlist, wishlistLoading, wishlistError, wishlistUserId]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function StoreFeedback() {
  const { wishlistError, clearWishlistError } = useStore();
  if (!wishlistError) return null;
  return <div className="store-feedback" role="alert">
    <span>{wishlistError}</span>
    <button type="button" aria-label="Dismiss wishlist error" onClick={clearWishlistError}>×</button>
  </div>;
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error("useStore must be used within StoreProvider");
  return context;
}
