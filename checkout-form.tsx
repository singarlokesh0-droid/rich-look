"use client";

import { FormEvent, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { useStore } from "@/components/store-provider";
import { formatPrice } from "@/lib/products";

export function CheckoutForm() {
  const { cart } = useStore();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [error, setError] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [discount, setDiscount] = useState(0);
  const [couponNotice, setCouponNotice] = useState("");
  const [couponValidatedFor, setCouponValidatedFor] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const subtotal = cart.reduce((total, line) => total + line.product.price * line.quantity, 0);
  const couponIsCurrent = couponValidatedFor === subtotal;
  const appliedDiscount = couponIsCurrent ? discount : 0;
  const shipping = subtotal - appliedDiscount >= 2999 ? 0 : 99;
  const total = subtotal - appliedDiscount + shipping;

  useEffect(() => {
    let active = true;
    const supabase = getSupabase();
    if (!supabase) {
      setProfileLoading(false);
      return () => { active = false; };
    }
    supabase.auth.getUser().then(({ data, error: authError }) => {
      if (!active) return;
      if (authError) setError(authError.message);
      if (data.user) {
        setEmail(data.user.email ?? "");
        setName(String(data.user.user_metadata?.full_name ?? ""));
      }
      setProfileLoading(false);
    }).catch(reason => {
      if (!active) return;
      setError(reason instanceof Error ? reason.message : "Could not load your account details.");
      setProfileLoading(false);
    });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const formData = new FormData(event.currentTarget);
    if (!cart.length) {
      setError("Your bag is empty.");
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setError("Checkout is unavailable until the store database is configured.");
      return;
    }
    if (couponCode.trim() && !couponIsCurrent) {
      setError("Reapply your coupon after changing your bag, or remove the coupon code.");
      return;
    }
    setBusy(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) {
        setError("Please sign in before placing your order.");
        return;
      }
      const address = {
        line1: String(formData.get("address")),
        line2: String(formData.get("address2") ?? "").trim(),
        city: String(formData.get("city")),
        state: String(formData.get("state")),
        postal_code: String(formData.get("postal"))
      };
      const { data: orderId, error: orderError } = await supabase.rpc("place_order", {
        p_customer_name: name.trim(),
        p_customer_email: email.trim(),
        p_phone: phone.trim(),
        p_address: address,
        p_payment_method: "cod",
        p_items: cart.map(line => ({ product_id: line.product.id, quantity: line.quantity, size: line.size, color: line.color })),
        p_coupon_code: couponCode.trim() || null
      });
      if (orderError) throw orderError;
      if (typeof orderId !== "string" || !orderId) throw new Error("The order was submitted but no order ID was returned.");
      window.dispatchEvent(new Event("richlook:cart-clear"));
      router.push(`/orders/${orderId}?placed=1`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to place your order. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function validateCoupon() {
    setError("");
    setCouponNotice("");
    const supabase = getSupabase();
    if (!supabase) {
      setError("Coupon validation requires the store database.");
      return;
    }
    if (!couponCode.trim()) {
      setDiscount(0);
      setCouponValidatedFor(null);
      setCouponNotice("Enter a coupon code.");
      return;
    }
    setValidatingCoupon(true);
    try {
      const { data, error: couponError } = await supabase.rpc("check_coupon", { p_code: couponCode.trim(), p_subtotal: subtotal });
      if (couponError) throw couponError;
      const result = Array.isArray(data) ? data[0] : data;
      if (!result) throw new Error("The coupon could not be validated.");
      const amount = Number((result as { discount?: number }).discount ?? 0);
      setDiscount(amount);
      setCouponValidatedFor(subtotal);
      setCouponCode(String((result as { code?: string }).code ?? couponCode).toUpperCase());
      setCouponNotice(amount > 0 ? `Coupon applied — ${formatPrice(amount)} off.` : "Coupon is valid, but no discount applies.");
    } catch (reason) {
      setDiscount(0);
      setCouponValidatedFor(null);
      setCouponNotice(reason instanceof Error ? reason.message : "Could not validate this coupon.");
    } finally {
      setValidatingCoupon(false);
    }
  }

  if (!cart.length) return <div className="empty-state checkout-empty"><h2>Your bag is empty.</h2><p>Add an item before continuing to checkout.</p><Link className="button" href="/shop">Explore the collection</Link></div>;

  return <div className="checkout-layout">
    <form className="checkout-form" onSubmit={submit}>
      <div className="checkout-heading"><div className="eyebrow">Secure checkout</div><h1 className="page-title">Delivery details</h1><p>Your order is reserved and stock is checked when you place it.</p></div>
      {error && <div className="notice error" role="alert">{error} {error.toLowerCase().includes("sign in") && <Link className="text-link" href="/login?next=%2Fcheckout">Sign in</Link>}</div>}
      <section className="checkout-section"><h2>Contact information</h2>
        <div className="field"><label htmlFor="checkout-name">Full name</label><input id="checkout-name" name="name" autoComplete="name" required maxLength={100} value={name} onChange={event => setName(event.target.value)} /></div>
        <div className="checkout-two-columns">
          <div className="field"><label htmlFor="checkout-phone">Mobile number</label><input id="checkout-phone" name="phone" type="tel" autoComplete="tel" required maxLength={24} pattern={"[0-9+\\(\\)\\- ]{8,24}"} title="Enter a valid phone number." value={phone} onChange={event => setPhone(event.target.value)} /></div>
          <div className="field"><label htmlFor="checkout-email">Email address</label><input id="checkout-email" name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} /></div>
        </div>
      </section>
      <section className="checkout-section"><h2>Delivery address</h2>
        <div className="field"><label htmlFor="checkout-address">Address</label><textarea id="checkout-address" name="address" autoComplete="address-line1" required maxLength={300} rows={3} /></div>
        <div className="field"><label htmlFor="checkout-address2">Apartment, suite, landmark (optional)</label><input id="checkout-address2" name="address2" autoComplete="address-line2" maxLength={300} /></div>
        <div className="checkout-two-columns">
          <div className="field"><label htmlFor="checkout-city">City</label><input id="checkout-city" name="city" autoComplete="address-level2" required maxLength={100} /></div>
          <div className="field"><label htmlFor="checkout-state">State</label><input id="checkout-state" name="state" autoComplete="address-level1" required maxLength={100} /></div>
        </div>
        <div className="field checkout-pin-field"><label htmlFor="checkout-postal">PIN code</label><input id="checkout-postal" name="postal" inputMode="numeric" autoComplete="postal-code" required pattern="[0-9]{6}" maxLength={6} title="Enter a 6-digit PIN code." /></div>
      </section>
      <section className="checkout-section"><h2>Payment method</h2>
        <fieldset className="checkout-payment-options"><legend className="sr-only">Choose a payment method</legend>
          <label className="checkout-payment-option selected"><input type="radio" name="payment" value="cod" defaultChecked /><span><strong>Cash on delivery</strong><small>Pay when your order arrives.</small></span></label>
          <label className="checkout-payment-option unavailable"><input type="radio" name="payment-upi" disabled /><span><strong>UPI</strong><small>Unavailable until a verified payment integration is configured.</small></span></label>
          <label className="checkout-payment-option unavailable"><input type="radio" name="payment-online" disabled /><span><strong>Online payment gateway</strong><small>No payment will be simulated or marked successful.</small></span></label>
        </fieldset>
      </section>
      <div className="checkout-coupon"><div className="field"><label htmlFor="checkout-coupon">Discount coupon</label><div className="checkout-coupon-entry"><input id="checkout-coupon" value={couponCode} onChange={event => { setCouponCode(event.target.value); setDiscount(0); setCouponValidatedFor(null); setCouponNotice(""); }} maxLength={40} /><button className="button button-outline button-small" type="button" disabled={validatingCoupon} onClick={() => void validateCoupon()}>{validatingCoupon ? "Checking…" : "Apply"}</button></div>{couponNotice && <small role="status">{couponNotice}</small>}{couponCode && !couponIsCurrent && couponValidatedFor !== null && <small>Bag changed. Apply the coupon again.</small>}</div></div>
      <button className="button checkout-submit" type="submit" disabled={busy || profileLoading}>{busy ? "Placing your order…" : profileLoading ? "Loading your details…" : "Place order · Cash on delivery"}</button>
      <p className="checkout-secure-note">Your payable amount and available stock are verified by the store database before an order is saved.</p>
    </form>
    <aside className="checkout-summary">
      <h2>Order summary</h2>
      <div className="checkout-summary-items">{cart.map(line => <div className="checkout-summary-item" key={`${line.product.id}-${line.size}-${line.color}`}>
        <div className="checkout-summary-image">{line.product.images[0] && <Image src={line.product.images[0]} alt="" fill sizes="64px" />}</div>
        <div><strong>{line.product.name}</strong><small>{line.color} · Size {line.size} · Qty {line.quantity}</small><small>{formatPrice(line.product.price * line.quantity)}</small></div>
      </div>)}</div>
      <div className="summary-line"><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div>
      {appliedDiscount > 0 && <div className="summary-line"><span>Coupon discount</span><strong>-{formatPrice(appliedDiscount)}</strong></div>}
      <div className="summary-line"><span>Delivery</span><strong>{shipping === 0 ? "Complimentary" : formatPrice(shipping)}</strong></div>
      <div className="summary-line checkout-total"><strong>Final payable amount</strong><strong>{formatPrice(total)}</strong></div>
      <p>Delivery is complimentary on orders of ₹2,999 or more after discounts.</p>
    </aside>
  </div>;
}
