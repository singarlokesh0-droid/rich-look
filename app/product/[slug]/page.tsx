import { SiteFrame } from "@/components/site-frame";
import { ProductDetails } from "@/components/product-details";
import { products } from "@/lib/products";
import { createClient } from "@supabase/supabase-js";
import type { Metadata } from "next";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = products.find(item => item.slug === slug);
  let name = product?.name;
  let description = product?.description;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    const supabase = createClient(url, key);
    const { data, error } = await supabase.from("products").select("name,description").eq("slug", slug).eq("active", true).maybeSingle();
    if (error) console.error("Could not load product metadata.", error);
    else { name = data?.name; description = data?.description; }
  }
  const title = name ? `${name} | RICH LOOK MEN'S COLLECTION` : "Product | RICH LOOK MEN'S COLLECTION";
  const metaDescription = description ?? "Discover RICH LOOK MEN'S COLLECTION essentials.";
  return { title, description: metaDescription, openGraph: { title, description: metaDescription, type: "website" } };
}
export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = products.find(item => item.slug === slug);
  return <SiteFrame><main className="page-shell"><div className="wrap"><div className="crumb">Home / Shop / {product?.name ?? "Product"}</div><ProductDetails slug={slug} /></div></main></SiteFrame>;
}
