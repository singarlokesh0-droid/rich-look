import { SiteFrame } from "@/components/site-frame";
import { ProductBrowser } from "@/components/product-browser";
import { CategoryDirectory } from "@/components/category-directory";

export const metadata = { title: "Shop All | RICH LOOK MEN'S COLLECTION", description: "Explore the complete RICH LOOK MEN'S COLLECTION collection." };

export default function ShopPage() {
  return <SiteFrame><main className="page-shell"><div className="wrap">
    <div className="crumb">Home / Shop all</div>
    <div className="section-head"><div><div className="eyebrow">The collection</div><h1 className="page-title">Shop all</h1></div></div>
    <CategoryDirectory />
    <div className="collection-all-heading"><div className="eyebrow">The complete edit</div><h2>All pieces</h2></div>
    <ProductBrowser />
  </div></main></SiteFrame>;
}
