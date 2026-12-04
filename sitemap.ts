import type { MetadataRoute } from "next";
import { categories, products } from "@/lib/products";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const staticPaths = ["", "/shop", "/shop/new-arrivals", "/shop/mens-clothing", "/shop/shirts", "/shop/t-shirts", "/shop/jeans", "/shop/accessories", "/about", "/contact", "/privacy", "/terms", "/returns"];
  let categoryNames = categories;
  let productSlugs = products.map(product => product.slug);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    const supabase = createClient(url, key);
    const [categoryResult, productResult] = await Promise.all([
      supabase.from("categories").select("name"),
      supabase.from("products").select("slug").eq("active", true)
    ]);
    if (categoryResult.error) console.error("Could not load category sitemap entries.", categoryResult.error);
    else categoryNames = (categoryResult.data ?? []).map(item => item.name);
    if (productResult.error) console.error("Could not load product sitemap entries.", productResult.error);
    else productSlugs = (productResult.data ?? []).map(item => item.slug);
  }
  const categoryPaths = categoryNames.map(category => `/shop/${category.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`);
  const productPaths = productSlugs.map(slug => `/product/${slug}`);
  return [...new Set([...staticPaths, ...categoryPaths, ...productPaths])].map(path => ({
    url: `${base}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "" ? "daily" as const : "weekly" as const,
    priority: path === "" ? 1 : 0.7
  }));
}
