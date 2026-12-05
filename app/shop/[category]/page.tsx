import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductBrowser } from "@/components/product-browser";
import { SiteFrame } from "@/components/site-frame";
import { shopCategories } from "@/lib/products";

const specialTitles: Record<string, string> = {
  "new-arrivals": "New Arrivals",
  "new-shirts": "New Shirts",
  "mens-clothing": "Men's Clothing",
  accessories: "Accessories"
};

function getCategoryTitle(slug: string) {
  return shopCategories.find(category => category.slug === slug)?.name
    ?? specialTitles[slug]
    ?? (slug === "sunglasses" ? "Goggles / Sunglasses" : slug.replace(/-/g, " "));
}

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  const title = getCategoryTitle(category);
  return { title: `${title} | RICH LOOK MEN'S COLLECTION`, description: `Shop ${title.toLowerCase()} at RICH LOOK MEN'S COLLECTION.` };
}

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  const title = getCategoryTitle(category);
  const imageSlug = category === "sunglasses" ? "goggles-sunglasses" : category;
  const categoryImage = shopCategories.find(entry => entry.slug === imageSlug)?.image
    ?? shopCategories.find(entry => entry.group === (category === "accessories" ? "Accessories" : "Clothing"))?.image
    ?? shopCategories[0].image;
  return <SiteFrame>
    <main className="page-shell collection-page">
      <div className="wrap">
        <div className="crumb"><Link href="/">Home</Link> / <Link href="/shop">Shop</Link> / {title}</div>
        <section className="collection-banner" style={{ backgroundImage: `linear-gradient(90deg, rgba(17, 18, 16, .78), rgba(17, 18, 16, .18)), url("${categoryImage}")` }}>
          <div className="collection-banner-copy">
            <div className="eyebrow">RICH LOOK MEN&apos;S COLLECTION · The considered edit</div>
            <h1>{title}</h1>
            <Link href="/shop" className="collection-banner-link">Explore every piece <ArrowRight size={15} /></Link>
          </div>
        </section>
        <ProductBrowser category={category} />
      </div>
    </main>
  </SiteFrame>;
}
