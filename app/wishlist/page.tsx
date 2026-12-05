"use client";

import Link from "next/link";
import { SiteFrame } from "@/components/site-frame";
import { ProductCard } from "@/components/product-card";
import { useEffect, useState } from "react";
import { useStore } from "@/components/store-provider";
import { products, type Product } from "@/lib/products";
import { getSupabase } from "@/lib/supabase";
import { mapDatabaseProduct } from "@/lib/product-mapping";

export default function WishlistPage() {
  const { wishlist, wishlistLoading } = useStore();
  const [inventory, setInventory] = useState<Product[]>(products);
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) { setInventoryLoading(false); return; }
    supabase.from("products").select("*").eq("active", true).then(({ data, error }) => {
      if (error) { setError("Could not load saved product details. Please refresh to try again."); console.error("Could not load saved product details.", error); setInventoryLoading(false); return; }
      setInventory((data ?? []).map(row => mapDatabaseProduct(row as Parameters<typeof mapDatabaseProduct>[0])));
      setInventoryLoading(false);
    });
  }, []);
  const saved = inventory.filter(product => wishlist.includes(product.id));
  return <SiteFrame><main className="page-shell"><div className="wrap"><div className="crumb">Home / Saved pieces</div><div className="section-head"><div><div className="eyebrow">Your edit</div><h1 className="page-title">Saved pieces</h1></div></div>
    {error && <div className="notice error" role="alert">{error}</div>}
    {wishlistLoading || inventoryLoading ? <p role="status">Loading your saved pieces…</p> : saved.length ? <div className="product-grid shop">{saved.map(item => <ProductCard key={item.id} product={item} />)}</div> : <div className="empty-state"><h2>Keep the pieces you love close.</h2><p>Your wishlist is empty for now.</p><Link className="button" href="/shop">Browse the collection</Link></div>}
  </div></main></SiteFrame>;
}
