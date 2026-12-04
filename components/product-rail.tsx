"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Product } from "@/lib/products";
import { ProductCard } from "@/components/product-card";
import { getSupabase } from "@/lib/supabase";
import { mapDatabaseProduct } from "@/lib/product-mapping";

export function ProductRail({ items, title, eyebrow, href = "/shop", filterKey }: { items: Product[]; title: string; eyebrow: string; href?: string; filterKey: "new" | "featured" | "best" | "sale" }) {
  const rail = useRef<HTMLDivElement>(null);
  const [inventory, setInventory] = useState(items);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    supabase.from("products").select("*").eq("active", true).then(({ data, error }) => {
      if (error) { console.error("Could not load a product rail.", error); return; }
      const all = (data ?? []).map(row => mapDatabaseProduct(row as Parameters<typeof mapDatabaseProduct>[0]));
      setInventory(all.filter(item => filterKey === "new" ? item.is_new : filterKey === "best" ? item.is_best_seller : filterKey === "sale" ? item.originalPrice > item.price : item.is_featured));
    });
  }, [filterKey]);
  function scroll(direction: number) {
    rail.current?.scrollBy({ left: direction * Math.max(260, rail.current.clientWidth * 0.72), behavior: "smooth" });
  }
  return <section className="section"><div className="wrap">
    <div className="section-head"><div><div className="eyebrow">{eyebrow}</div><h2>{title}</h2></div><div style={{ display: "flex", alignItems: "center", gap: 18 }}><Link className="text-link" href={href}>View all</Link><div className="rail-arrows"><button aria-label={`Scroll ${title} left`} onClick={() => scroll(-1)}><ArrowLeft size={15} /></button><button aria-label={`Scroll ${title} right`} onClick={() => scroll(1)}><ArrowRight size={15} /></button></div></div></div>
    <div className="rails" ref={rail}>{inventory.map(product => <ProductCard key={product.id} product={product} />)}</div>
  </div></section>;
}
