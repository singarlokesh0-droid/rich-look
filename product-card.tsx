"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Heart, ShoppingBag } from "lucide-react";
import { formatPrice, type Product } from "@/lib/products";
import { useStore } from "@/components/store-provider";

export function ProductCard({ product }: { product: Product }) {
  const { addToCart, wishlist, toggleWishlist } = useStore();
  const [added, setAdded] = useState(false);
  const discounted = product.originalPrice > product.price
    ? Math.round((1 - product.price / product.originalPrice) * 100) : 0;
  function quickAdd() {
    if (product.stock < 1) return;
    addToCart(product, product.sizes[0] ?? "One size", product.colors[0] ?? "Default");
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  }
  return (
    <article className="product-card">
      <div className="product-image">
        <Link href={`/product/${product.slug}`} aria-label={`View ${product.name}`}>
          <Image src={product.images[0]} alt={product.name} fill sizes="(max-width: 680px) 50vw, (max-width: 950px) 33vw, 25vw" />
        </Link>
        <div className="product-badges">
          {product.is_new && <span className="badge">New Arrival</span>}
          {product.is_best_seller && <span className="badge">Best Seller</span>}
          {discounted > 0 && <span className="badge discount-badge">Discount</span>}
        </div>
        <button className="wish-button" onClick={() => toggleWishlist(product.id)} aria-label="Toggle wishlist">
          <Heart size={16} fill={wishlist.includes(product.id) ? "#b39159" : "none"} color={wishlist.includes(product.id) ? "#b39159" : "currentColor"} />
        </button>
      </div>
      <div className="product-meta">
        <div className="product-brand">{product.brand}</div>
        <Link className="product-name" href={`/product/${product.slug}`}>{product.name}</Link>
        <div className="price-line"><strong>{formatPrice(product.price)}</strong><span className="old-price">{formatPrice(product.originalPrice)}</span>{discounted > 0 && <span className="sale">{discounted}% off</span>}</div>
        <button className="button button-outline button-small product-quick-add" type="button" disabled={product.stock < 1} onClick={quickAdd}><ShoppingBag size={14} />{product.stock < 1 ? "Sold out" : added ? "Added to bag" : "Add to bag"}</button>
      </div>
    </article>
  );
}
