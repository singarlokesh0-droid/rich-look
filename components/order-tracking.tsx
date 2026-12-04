"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { formatPrice } from "@/lib/products";

type OrderItem = { product_name: string; quantity: number; unit_price: number; size: string; color: string };
type TrackedOrder = {
  id: string;
  customer_name: string;
  customer_email: string;
  phone: string;
  address: Record<string, string>;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  coupon_code: string | null;
  payment_method: string;
  payment_status: string;
  status: string;
  created_at: string;
  order_items: OrderItem[];
};

const orderStatuses = ["pending", "confirmed", "processing", "shipped", "delivered"];

export function OrderTracking({ orderId, newlyPlaced = false }: { orderId: string; newlyPlaced?: boolean }) {
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const loadOrder = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) {
      setError("Order tracking requires the store database.");
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) {
        setOrder(null);
        setError("Sign in with the account used to place this order to view its tracking details.");
        setLoading(false);
        return;
      }
      const { data, error: orderError } = await supabase.from("orders")
        .select("id,customer_name,customer_email,phone,address,subtotal,discount,shipping,total,coupon_code,payment_method,payment_status,status,created_at,order_items(product_name,quantity,unit_price,size,color)")
        .eq("id", orderId)
        .maybeSingle();
      if (orderError) throw orderError;
      if (!data) {
        setError("Order not found, or you do not have permission to view it.");
        setOrder(null);
      } else {
        setOrder(data as TrackedOrder);
        setError("");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load this order.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [orderId]);

  async function cancelOrder() {
    if (!window.confirm("Cancel this order? This action cannot be undone.")) return;
    const supabase = getSupabase();
    if (!supabase) {
      setError("Order cancellation requires the store database.");
      return;
    }
    setError("");
    setCancelling(true);
    try {
      const { error: cancelError } = await supabase.rpc("cancel_customer_order", { p_order_id: orderId });
      if (cancelError) throw cancelError;
      await loadOrder();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not cancel this order.");
    } finally {
      setCancelling(false);
    }
  }

  useEffect(() => {
    void loadOrder();
    const supabase = getSupabase();
    if (!supabase) return;
    const refreshTimer = window.setInterval(() => { void loadOrder(); }, 30000);
    const channel = supabase.channel(`order-tracking-${orderId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${orderId}` }, () => { void loadOrder(); })
      .subscribe();
    return () => {
      window.clearInterval(refreshTimer);
      void supabase.removeChannel(channel);
    };
  }, [loadOrder, orderId, refreshKey]);

  if (loading || (order && order.id !== orderId)) return <div className="order-tracking-loading" role="status">{error || "Loading order details…"}</div>;
  if (!order) return <div className="empty-state order-tracking-error"><h2>Order details unavailable</h2><p>{error}</p>{error.toLowerCase().includes("sign in") && <Link className="button" href="/login">Sign in</Link>}<Link className="button button-outline" href="/orders">Back to my orders</Link></div>;

  const currentStatus = order.status.toLowerCase();
  const currentStep = orderStatuses.indexOf(currentStatus);
  const address = order.address ?? {};
  const addressLines = [address.line1, address.line2, address.city, address.state, address.postal_code].filter(Boolean);

  return <section className="order-tracking">
    <div className="order-tracking-heading">
      <div><div className="eyebrow">{newlyPlaced ? "Order confirmed" : "Order tracking"}</div><h1 className="page-title">{newlyPlaced ? "Thank you for your order." : "Track your order"}</h1><p>{newlyPlaced ? "Your order has been saved. We will update its status as it moves through fulfilment." : "View the latest fulfilment status and order details."}</p></div>
      <div className="order-tracking-actions">
        {["pending", "confirmed"].includes(order?.status.toLowerCase() ?? "") && <button className="button button-outline button-small" type="button" disabled={cancelling} onClick={() => void cancelOrder()}>{cancelling ? "Cancelling…" : "Cancel order"}</button>}
        <button className="button button-outline button-small" type="button" disabled={refreshing} onClick={() => { setRefreshing(true); setRefreshKey(key => key + 1); }}>{refreshing ? "Refreshing…" : "Refresh status"}</button>
      </div>
    </div>
    {error && <div className="notice error" role="alert">{error}</div>}
    <div className="order-tracking-card">
      <div className="order-tracking-id"><div><span>Order ID</span><strong>{order.id.toUpperCase()}</strong></div><div><span>Placed</span><strong>{new Date(order.created_at).toLocaleString()}</strong></div><span className={`order-status-pill ${currentStatus}`}>{currentStatus}</span></div>
      {currentStatus === "cancelled" ? <div className="order-cancelled-state">This order was cancelled. Contact the store if you need help.</div> :
        <ol className="order-status-steps" aria-label="Order progress">{orderStatuses.map((status, index) => <li className={index <= currentStep ? "complete" : ""} key={status}><span className="order-status-dot" /><span>{status[0].toUpperCase() + status.slice(1)}</span></li>)}</ol>}
    </div>
    <div className="order-tracking-grid">
      <section className="order-tracking-card"><h2>Items ordered</h2>{order.order_items.map((item, index) => <div className="order-tracking-item" key={`${item.product_name}-${index}`}><div><strong>{item.product_name}</strong><small>{item.color} · Size {item.size} · Qty {item.quantity}</small></div><strong>{formatPrice(Number(item.unit_price) * item.quantity)}</strong></div>)}
        <div className="order-tracking-totals"><div><span>Subtotal</span><span>{formatPrice(Number(order.subtotal))}</span></div>{Number(order.discount) > 0 && <div><span>Discount{order.coupon_code ? ` · ${order.coupon_code}` : ""}</span><span>-{formatPrice(Number(order.discount))}</span></div>}<div><span>Delivery</span><span>{Number(order.shipping) === 0 ? "Complimentary" : formatPrice(Number(order.shipping))}</span></div><div className="order-tracking-final-total"><strong>Amount due on delivery</strong><strong>{formatPrice(Number(order.total))}</strong></div></div>
      </section>
      <section className="order-tracking-card"><h2>Delivery & payment</h2><p><strong>{order.customer_name}</strong><br />{order.phone}<br />{order.customer_email}</p><p>{addressLines.map((line, index) => <span key={`${line}-${index}`}>{line}{index < addressLines.length - 1 ? ", " : ""}</span>)}</p><div className="order-payment-details"><span>Payment method</span><strong>{order.payment_method === "cod" ? "Cash on delivery" : order.payment_method.toUpperCase()}</strong><span>Payment status</span><strong>{order.payment_status}</strong></div></section>
    </div>
    <Link className="text-link order-back-link" href="/orders">View all my orders</Link>
  </section>;
}
