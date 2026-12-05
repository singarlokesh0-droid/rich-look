"use client";

import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { SiteFrame } from "@/components/site-frame";
import { useStore } from "@/components/store-provider";
import { formatPrice, products } from "@/lib/products";
import { ProductCard } from "@/components/product-card";

export default function CartPage() {
  const { cart, changeQuantity, removeFromCart } = useStore();
  const subtotal = cart.reduce((total, item) => total + item.product.price * item.quantity, 0);
  const relatedCategory = cart[0]?.product.category;
  const inCart = new Set(cart.map(line => line.product.id));
  const recommendations = [
    ...products.filter(product => !inCart.has(product.id) && product.category === relatedCategory),
    ...products.filter(product => !inCart.has(product.id) && product.category !== relatedCategory)
  ].slice(0, 4);
  return <SiteFrame><main className="page-shell"><div className="wrap">
    <div className="crumb">Home / Shopping bag</div><h1 className="page-title">Your shopping bag</h1>
    {!cart.length ? <div className="empty-state" style={{ marginTop: 30 }}><h2>Your bag is taking a breather.</h2><p>Find something that feels like you.</p><Link className="button" href="/shop">Explore the collection</Link></div> :
      <div className="cart-layout" style={{ marginTop: 25 }}><div>{cart.map(line => <div className="cart-row" key={`${line.product.id}-${line.size}-${line.color}`}>
        <Link href={`/product/${line.product.slug}`}><img src={line.product.images[0]} alt={line.product.name} /></Link>
        <div className="cart-item-details"><Link href={`/product/${line.product.slug}`}><strong>{line.product.name}</strong></Link><p className="product-brand">{line.product.brand}</p><p className="product-brand">{line.color} · Size {line.size}</p>{line.quantity > line.product.stock && <p className="cart-stock-warning">Only {line.product.stock} currently available. Adjust the quantity before checkout.</p>}<div className="qty-control"><button type="button" aria-label={`Decrease ${line.product.name} quantity`} disabled={line.quantity <= 1} onClick={() => changeQuantity(line.product.id, line.size, line.color, line.quantity - 1)}><Minus size={13} /></button><span>{line.quantity}</span><button type="button" aria-label={`Increase ${line.product.name} quantity`} disabled={line.quantity >= line.product.stock} onClick={() => changeQuantity(line.product.id, line.size, line.color, line.quantity + 1)}><Plus size={13} /></button></div></div>
        <div className="cart-line-price"><strong>{formatPrice(line.product.price * line.quantity)}</strong><small>{formatPrice(line.product.price)} each</small><button className="icon-btn" style={{ marginTop: 12 }} onClick={() => removeFromCart(line.product.id, line.size, line.color)} aria-label={`Remove ${line.product.name} from bag`}><Trash2 size={15} /></button></div>
      </div>)}</div>
      <aside className="summary"><h3>Order summary</h3><div className="summary-line"><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div><div className="summary-line"><span>Delivery</span><span>{subtotal >= 2999 ? "Complimentary" : formatPrice(99)}</span></div><hr /><div className="summary-line"><strong>Total</strong><strong>{formatPrice(subtotal + (subtotal >= 2999 ? 0 : 99))}</strong></div><Link className="button" href="/checkout">Continue to checkout</Link><p style={{ fontSize: 11, color: "#777" }}>Shipping is complimentary above ₹2,999. Discounts can be applied at checkout.</p></aside></div>}
    {recommendations.length > 0 && <section className="section cart-recommendations"><div className="section-head"><div><div className="eyebrow">Considered additions</div><h2>You may also like</h2></div><Link className="text-link" href="/shop">View all</Link></div><div className="product-grid">{recommendations.map(product => <ProductCard key={product.id} product={product} />)}</div></section>}
  </div></main></SiteFrame>;
}
