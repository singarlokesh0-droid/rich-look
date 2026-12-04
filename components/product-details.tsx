"use client";

import { useEffect, useState } from "react";
import { Heart, ShoppingBag, X } from "lucide-react";
import { ProductCard } from "@/components/product-card";
import { useStore } from "@/components/store-provider";
import { formatPrice, products as seedProducts, type Product } from "@/lib/products";
import { getSupabase } from "@/lib/supabase";
import { mapDatabaseProduct } from "@/lib/product-mapping";

export function ProductDetails({ slug }: { slug: string }) {
  const [product, setProduct] = useState<Product | undefined>(seedProducts.find(item => item.slug === slug));
  const [loading, setLoading] = useState(!seedProducts.some(item => item.slug === slug));
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [added, setAdded] = useState(false);
  const [zoomed, setZoomed] = useState("");
  const { addToCart, wishlist, toggleWishlist } = useStore();
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) { setLoading(false); return; }
    supabase.from("products").select("*").eq("slug", slug).eq("active", true).maybeSingle().then(({ data, error }) => {
      if (error) console.error("Could not load product details.", error);
      setProduct(data ? mapDatabaseProduct(data as Parameters<typeof mapDatabaseProduct>[0]) : undefined);
      setLoading(false);
    });
  }, [slug]);
  useEffect(() => {
    if (!zoomed) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setZoomed(""); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [zoomed]);
  if (loading) return <p>Loading this piece…</p>;
  if (!product) return <div className="empty-state"><h2>We couldn’t find that piece.</h2><a className="button" href="/shop">Continue shopping</a></div>;
  const selectedSize = size || product.sizes[0] || "One size";
  const selectedColor = color || product.colors[0] || "Default";
  const related = seedProducts.filter(item => item.id !== product.id && item.category === product.category).slice(0, 4);
  function add() {
    if (!product || product.stock < 1) return;
    addToCart(product, selectedSize, selectedColor);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1800);
  }
  return <>
    <div className="product-detail">
      <div className="gallery">{product.images.map((image, index) => <button className="gallery-image" key={`${image}-${index}`} onClick={() => setZoomed(image)} aria-label={`Zoom ${product.name} view ${index + 1}`}><img src={image} alt={`${product.name} view ${index + 1}`} /></button>)}</div>
      <div className="detail-info"><div className="eyebrow">{product.brand} · {product.category}</div><h1>{product.name}</h1>
        <div className="detail-price">{formatPrice(product.price)} <span className="old-price">{formatPrice(product.originalPrice)}</span></div>
        <p>{product.description}</p><p>{product.stock > 0 ? `${product.stock} in stock · Ready to ship` : "Currently out of stock"}</p>
        {product.sizes.length > 0 && <><span className="choice-label">Select size</span><div className="choice-row">{product.sizes.map(item => <button key={item} className={`choice ${selectedSize === item ? "selected" : ""}`} onClick={() => setSize(item)}>{item}</button>)}</div></>}
        {product.colors.length > 0 && <><span className="choice-label">Colour · {selectedColor}</span><div className="choice-row">{product.colors.map(item => <button key={item} className={`choice ${selectedColor === item ? "selected" : ""}`} onClick={() => setColor(item)}>{item}</button>)}</div></>}
        <div className="detail-actions"><button className="button" disabled={product.stock < 1} onClick={add}><ShoppingBag size={15} />{added ? "Added to bag" : "Add to bag"}</button><button className="button button-outline" aria-label="Toggle wishlist" onClick={() => toggleWishlist(product!.id)}><Heart size={16} fill={wishlist.includes(product.id) ? "#b39159" : "none"} /></button></div>
        <p>Complimentary delivery over ₹2,999. Easy returns within 7 days.</p>
      </div>
      {zoomed && <div className="lightbox" role="dialog" aria-modal="true" aria-label="Product image zoom" onClick={() => setZoomed("")}><button aria-label="Close image zoom" onClick={() => setZoomed("")}><X size={22} /></button><img src={zoomed} alt={`${product.name} enlarged`} /></div>}
    </div>
    {related.length > 0 && <section className="section"><div className="section-head"><div><div className="eyebrow">Made to go together</div><h2>You may also like</h2></div></div><div className="product-grid">{related.map(item => <ProductCard key={item.id} product={item} />)}</div></section>}
  </>;
}
