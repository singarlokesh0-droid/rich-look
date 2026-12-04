import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import { SiteFrame } from "@/components/site-frame";
import { products } from "@/lib/products";
import { ProductRail } from "@/components/product-rail";
import { CategoryGrid } from "@/components/category-grid";

const categories = [
  { title: "Shirts", href: "/shop/shirts", image: "https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=700&q=80" },
  { title: "T-Shirts", href: "/shop/t-shirts", image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=700&q=80" },
  { title: "Jeans", href: "/shop/jeans", image: "https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=700&q=80" },
  { title: "Accessories", href: "/shop/accessories", image: "https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=700&q=80" }
];

export default function Home() {
  const newArrivals = products.filter(product => product.is_new);
  const bestSellers = products.filter(product => product.is_best_seller);

  return <SiteFrame>
    <main className="home-page">
      <section className="hero home-hero">
        <div className="wrap">
          <div className="hero-copy">
            <div className="eyebrow">A considered wardrobe · RICH LOOK</div>
            <h1>Make room<br />for better.</h1>
            <p>Modern essentials, thoughtfully chosen. Discover pieces made to feel like you — today, and for seasons to come.</p>
            <div className="home-hero-actions">
              <Link className="button button-light" href="/shop/new-arrivals">Discover the new season <ArrowRight size={14} /></Link>
              <Link className="home-hero-link" href="/shop">Explore all pieces</Link>
            </div>
          </div>
          <a className="hero-scroll" href="#new-arrivals"><span>Scroll to discover</span><ArrowDown size={14} /></a>
          <div className="hero-edition">THE EVERYDAY EDIT <span>—</span> 01 / 04</div>
        </div>
      </section>

      <section className="home-promises" aria-label="The RICH LOOK experience">
        <div className="wrap">
          <div><span className="promise-mark">01</span><span>Considered essentials</span></div>
          <div><span className="promise-mark">02</span><span>Made for everyday</span></div>
          <div><span className="promise-mark">03</span><span>Complimentary delivery over ₹2,999</span></div>
        </div>
      </section>

      <div id="new-arrivals">
        <ProductRail items={newArrivals} title="New arrivals" eyebrow="Just landed · Meet your next favourites" href="/shop/new-arrivals" filterKey="new" />
      </div>

      <section className="section home-categories">
        <div className="wrap">
          <div className="section-head">
            <div><div className="eyebrow">The RICH LOOK wardrobe</div><h2>Find your everyday.</h2></div>
            <Link className="text-link" href="/shop">Shop all pieces</Link>
          </div>
          <CategoryGrid fallback={categories.map(item => ({ name: item.title, slug: item.href.split("/").pop() ?? "", image: item.image }))} />
        </div>
      </section>

      <ProductRail items={products.filter(product => product.is_featured)} title="Trending now" eyebrow="In good company · The pieces on repeat" filterKey="featured" />
      <ProductRail items={bestSellers} title="Best sellers" eyebrow="Loved for a reason" filterKey="best" />

      <section className="section home-editorial">
        <div className="wrap">
          <div className="split-banner">
            <div className="split-photo" role="img" aria-label="A relaxed, modern everyday look" />
            <div className="split-copy">
              <div className="eyebrow">The RICH LOOK standard</div>
              <h2>Less, but<br />better.</h2>
              <p>Versatile pieces. Thoughtful details. Quality you can feel. Build a wardrobe that works as hard as you do.</p>
              <Link className="button" href="/about">Our point of view <ArrowRight size={14} /></Link>
            </div>
          </div>
        </div>
      </section>

      <ProductRail items={products.filter(product => product.originalPrice > product.price)} title="A little something extra" eyebrow="Selected pieces · At a considered price" filterKey="sale" />

      <section className="home-last-word">
        <div className="wrap">
          <div className="eyebrow">Wear it your way</div>
          <h2>Good style is<br /><em>always</em> personal.</h2>
          <Link className="button button-light" href="/shop">Find your next favourite <ArrowRight size={14} /></Link>
        </div>
      </section>
    </main>
  </SiteFrame>;
}
