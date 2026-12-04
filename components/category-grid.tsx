"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

type CategoryTile = { name: string; slug: string; image_url?: string | null; image?: string };
export function CategoryGrid({ fallback }: { fallback: CategoryTile[] }) {
  const [tiles, setTiles] = useState(fallback);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    supabase.from("categories").select("name,slug,image_url").order("created_at").then(({ data, error }) => {
      if (error) { console.error("Could not load store categories.", error); return; }
      setTiles((data ?? []) as CategoryTile[]);
    });
  }, []);
  return <div className="category-grid">{tiles.slice(0, 8).map(item => {
    const original = fallback.find(fallbackItem => fallbackItem.name.toLowerCase() === item.name.toLowerCase());
    const image = item.image_url || original?.image;
    return <Link className="category-tile" key={item.slug} href={`/shop/${item.slug}`} style={image ? { backgroundImage: `url("${image}")` } : { background: "#36352f" }}><span>{item.name} <ArrowRight size={16} /></span></Link>;
  })}</div>;
}
