import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import { CategoryGrid } from "@/components/category-grid";
import { ProductRail } from "@/components/product-rail";
import { SiteFrame } from "@/components/site-frame";
import { products, shopCategories } from "@/lib/products";

export default function HomePage() {
  return <SiteFrame>
    <main className="home-page">
      <section className="home-hero">
        <div className="wrap">
          <div className="hero-copy">
            <div className="eyebrow">The new season, considered</div>
            <h1>Upgrade Your Style.<br />Define Your Look.</h1>
            <p>Thoughtful wardrobe essentials, modern menswear and accessories made for the way you move through every day.</p>
            <div className="home-hero-actions">
              <Link className="button button-light" href="/shop">Explore the collection <ArrowRight size={14} /></Link>
              <Link className="home-hero-link" href="/shop/new-arrivals">Discover new arrivals</Link>
            </div>
          </div>
          <a className="hero-scroll" href="#home-edit"><ArrowDown size={13} /> Explore the edit</a>
          <div className="hero-edition">RICH LOOK MEN&apos;S COLLECTION <span>·</span> EST. FOR EVERY DAY</div>
        </div>
      </section>

      <section className="home-promises" aria-label="Our promises">
        <div className="wrap">
          <div><span className="promise-mark">01</span> Considered everyday essentials</div>
          <div><span className="promise-mark">02</span> Quality made to last</div>
          <div><span className="promise-mark">03</span> Easy, secure checkout</div>
        </div>
      </section>

      <div id="home-edit">
        <section className="section home-categories">
          <div className="wrap">
            <div className="section-head">
              <div><div className="eyebrow">Find your next favourite</div><h2>Shop by category</h2></div>
              <Link className="text-link" href="/shop">Explore all</Link>
            </div>
            <CategoryGrid fallback={shopCategories.slice(0, 8)} />
          </div>
        </section>

        <ProductRail
          eyebrow="Fresh from the edit"
          title="New arrivals"
          href="/shop/new-arrivals"
          filterKey="new"
          items={products.filter(product => product.is_new)}
        />
        <ProductRail
          eyebrow="Chosen for you"
          title="The RICH LOOK MEN'S COLLECTION favourites"
          href="/shop"
          filterKey="featured"
          items={products.filter(product => product.is_featured)}
        />

        <section className="section home-editorial">
          <div className="wrap">
            <div className="split-banner">
              <div className="split-photo" role="img" aria-label="A modern everyday outfit" />
              <div className="split-copy">
                <div className="eyebrow">A wardrobe, made personal</div>
                <h2>Good style.<br />No overthinking.</h2>
                <p>Build a wardrobe around versatile pieces, considered details and the confidence to make them your own.</p>
                <Link className="button" href="/about">Our point of view <ArrowRight size={14} /></Link>
              </div>
            </div>
          </div>
        </section>

        <ProductRail
          eyebrow="Worth a closer look"
          title="Best sellers"
          href="/shop"
          filterKey="best"
          items={products.filter(product => product.is_best_seller)}
        />
      </div>

      <section className="home-last-word">
        <div className="eyebrow">Make it yours</div>
        <h2>Wear what feels <em>like you.</em></h2>
        <Link className="button button-light" href="/shop">Shop the collection <ArrowRight size={14} /></Link>
      </section>
    </main>
  </SiteFrame>;
}