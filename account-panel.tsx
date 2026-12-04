"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { formatPrice } from "@/lib/products";
import { normalizePhone } from "@/lib/phone";

type CustomerOrder = { id: string; created_at: string; status: string; total: number };
type Address = {
  id: string;
  recipient_name: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postal_code: string;
};

export function AccountPanel({ ordersOnly = false }: { ordersOnly?: boolean }) {
  const supabase = useMemo(() => getSupabase(), []);
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState("");
  const [name, setName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [authPhone, setAuthPhone] = useState("");
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [editingAddress, setEditingAddress] = useState<string | null>(null);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [pendingPhone, setPendingPhone] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) {
      setError("Account services require Supabase configuration.");
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) {
        setEmail("");
        setUserId("");
        return;
      }
      const [profileResult, orderResult, addressResult] = await Promise.all([
        supabase.from("profiles").select("full_name,phone").eq("id", user.id).single(),
        supabase.from("orders").select("id,created_at,status,total").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("addresses").select("id,recipient_name,phone,line1,line2,city,state,postal_code").eq("user_id", user.id).order("created_at", { ascending: false })
      ]);
      if (profileResult.error) throw profileResult.error;
      if (orderResult.error) throw orderResult.error;
      if (addressResult.error) throw addressResult.error;
      setUserId(user.id);
      setEmail(user.email ?? "");
      setNewEmail(user.email ?? "");
      setName(profileResult.data.full_name ?? "");
      setPhone(profileResult.data.phone ?? "");
      setAuthPhone(user.phone ?? "");
      setOrders((orderResult.data ?? []) as CustomerOrder[]);
      setAddresses((addressResult.data ?? []) as Address[]);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    let active = true;
    void load().catch(reason => {
      if (active) {
        setError(reason instanceof Error ? reason.message : "Could not load your account.");
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, [load]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) {
      setError("Enter a mobile number with country code, such as +91 9876543210.");
      return;
    }
    if (!supabase) return setError("Account services require Supabase configuration.");
    setBusy("profile");
    try {
      const { error: saveError } = await supabase.rpc("update_my_profile", {
        p_full_name: name.trim(),
        p_phone: normalizedPhone
      });
      if (saveError) throw saveError;
      setPhone(normalizedPhone);
      setNotice(normalizedPhone === authPhone
        ? "Your profile has been updated."
        : "Your profile has been updated. Verify your mobile below to enable mobile sign-in.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update your profile.");
    } finally {
      setBusy("");
    }
  }

  async function changeEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const nextEmail = newEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (nextEmail.toLowerCase() === email.toLowerCase()) {
      setNotice("This is already the email address on your account.");
      return;
    }
    if (!supabase) return setError("Account services require Supabase configuration.");
    setBusy("email");
    try {
      const { error: updateError } = await supabase.auth.updateUser({ email: nextEmail });
      if (updateError) throw updateError;
      setNotice("Confirm the email change using the verification link sent by Supabase. Your current email stays active until verification.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not request an email change.");
    } finally {
      setBusy("");
    }
  }

  async function requestPhoneVerification() {
    setError("");
    setNotice("");
    const normalizedPhone = normalizePhone(phone);
    if (!supabase) return setError("Account services require Supabase configuration.");
    if (!normalizedPhone) return setError("Save a valid mobile number with country code first.");
    setBusy("phone");
    try {
      const { error: updateError } = await supabase.auth.updateUser({ phone: normalizedPhone });
      if (updateError) throw updateError;
      setPendingPhone(normalizedPhone);
      setOtp("");
      setOtpSent(true);
      setNotice("A verification code was sent to your mobile number.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not send a mobile verification code.");
    } finally {
      setBusy("");
    }
  }

  async function verifyPhone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!supabase) return setError("Account services require Supabase configuration.");
    setBusy("verify-phone");
    try {
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        phone: pendingPhone,
        token: otp.trim(),
        type: "phone_change"
      });
      if (verifyError) throw verifyError;
      if (!data.user) throw new Error("Verification succeeded but no customer session was returned. Please sign in again.");
      setAuthPhone(data.user.phone ?? pendingPhone);
      setOtpSent(false);
      setNotice("Mobile number verified. You can now sign in with this number and your password.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The verification code could not be confirmed.");
    } finally {
      setBusy("");
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password.length < 8) return setError("Use a password with at least 8 characters.");
    if (password !== String(form.get("confirmPassword") ?? "")) return setError("Your passwords do not match.");
    if (!supabase) return setError("Account services require Supabase configuration.");
    setBusy("password");
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      formElement.reset();
      setNotice("Your password has been changed.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not change your password.");
    } finally {
      setBusy("");
    }
  }

  async function saveAddress(event: FormEvent<HTMLFormElement>, addressId?: string) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!supabase || !userId) return setError("Please sign in again to manage delivery addresses.");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const values = {
      recipient_name: String(form.get("name") ?? "").trim(),
      phone: String(form.get("phone") ?? "").trim(),
      line1: String(form.get("line1") ?? "").trim(),
      line2: String(form.get("line2") ?? "").trim(),
      city: String(form.get("city") ?? "").trim(),
      state: String(form.get("state") ?? "").trim(),
      postal_code: String(form.get("postal") ?? "").trim()
    };
    if (!/^\d{6}$/.test(values.postal_code)) {
      setError("Enter a valid 6-digit PIN code.");
      return;
    }
    setBusy(addressId ? `address-${addressId}` : "address-new");
    try {
      if (addressId) {
        const { error: saveError } = await supabase.from("addresses").update(values).eq("id", addressId).eq("user_id", userId);
        if (saveError) throw saveError;
      } else {
        const { error: saveError } = await supabase.from("addresses").insert({ user_id: userId, ...values });
        if (saveError) throw saveError;
        formElement.reset();
      }
      setEditingAddress(null);
      setNotice(addressId ? "Delivery address updated." : "Delivery address saved.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this delivery address.");
    } finally {
      setBusy("");
    }
  }

  async function removeAddress(id: string) {
    if (!supabase || !userId) return;
    setError("");
    setNotice("");
    setBusy(`delete-address-${id}`);
    try {
      const { error: deleteError } = await supabase.from("addresses").delete().eq("id", id).eq("user_id", userId);
      if (deleteError) throw deleteError;
      setNotice("Delivery address removed.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not remove this address.");
    } finally {
      setBusy("");
    }
  }

  async function cancelOrder(id: string) {
    if (!supabase || !window.confirm("Cancel this order? This action cannot be undone.")) return;
    setError("");
    setNotice("");
    setBusy(`cancel-${id}`);
    try {
      const { error: cancelError } = await supabase.rpc("cancel_customer_order", { p_order_id: id });
      if (cancelError) throw cancelError;
      setNotice("Your order has been cancelled.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not cancel this order.");
    } finally {
      setBusy("");
    }
  }

  async function signOut() {
    if (!supabase) return;
    setBusy("signout");
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      setError(signOutError.message);
      setBusy("");
    } else {
      window.location.assign("/");
    }
  }

  if (loading) return <p role="status">Loading your account…</p>;
  if (!email) return <div className="empty-state"><h2>Your account, all in one place.</h2><p>Sign in to see orders and manage your details.</p><Link className="button" href="/login">Sign in</Link> &nbsp; <Link className="button button-outline" href="/register">Create account</Link></div>;

  return <div className="customer-account">
    <div className="admin-top"><div><div className="eyebrow">{email}</div><h1 className="page-title">{ordersOnly ? "My orders" : "My account"}</h1></div><button className="button button-outline button-small" disabled={busy === "signout"} onClick={() => void signOut()}>{busy === "signout" ? "Signing out…" : "Sign out"}</button></div>
    {error && <div className="notice error" role="alert">{error}</div>}
    {notice && <div className="notice" role="status">{notice}</div>}
    <section className="admin-card">
      <h2>Order history</h2>
      {orders.length ? <div className="table-scroll"><table><thead><tr><th>Order</th><th>Date</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead><tbody>{orders.map(order => {
        const canCancel = ["pending", "confirmed"].includes(order.status.toLowerCase());
        return <tr key={order.id}>
          <td><Link className="text-link" href={`/orders/${order.id}`}>#{order.id.slice(0, 8).toUpperCase()}</Link></td>
          <td>{new Date(order.created_at).toLocaleDateString()}</td>
          <td>{formatPrice(Number(order.total))}</td>
          <td><span className="status">{order.status}</span></td>
          <td><div className="customer-order-actions"><Link className="text-link" href={`/orders/${order.id}`}>Details</Link>{canCancel && <button className="text-button" type="button" disabled={busy === `cancel-${order.id}`} onClick={() => void cancelOrder(order.id)}>{busy === `cancel-${order.id}` ? "Cancelling…" : "Cancel"}</button>}</div></td>
        </tr>;
      })}</tbody></table></div> : <p>No orders yet. <Link className="text-link" href="/shop">Explore the collection</Link></p>}
    </section>
    {!ordersOnly && <>
      <section className="admin-card">
        <h2>Personal details</h2>
        <form method="post" onSubmit={saveProfile}>
          <div className="admin-form">
            <div className="field"><label htmlFor="account-name">Full name</label><input id="account-name" value={name} onChange={event => setName(event.target.value)} required maxLength={100} autoComplete="name" /></div>
            <div className="field"><label htmlFor="account-phone">Mobile number</label><input id="account-phone" type="tel" value={phone} onChange={event => setPhone(event.target.value)} required autoComplete="tel" placeholder="+91 9876543210" /></div>
          </div>
          <button className="button" type="submit" disabled={busy === "profile"}>{busy === "profile" ? "Saving…" : "Save personal details"}</button>
        </form>
        <div className="account-phone-status">
          {authPhone && normalizePhone(authPhone) === normalizePhone(phone)
            ? <p className="account-verified">Mobile sign-in is enabled for {authPhone}.</p>
            : <><p>Verify this mobile number with Supabase Auth to enable password sign-in by phone.</p>{otpSent
              ? <form className="inline-verify-form" method="post" onSubmit={verifyPhone}><div className="field"><label htmlFor="phone-otp">Verification code</label><input id="phone-otp" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={event => setOtp(event.target.value)} required maxLength={10} /></div><button className="button button-small" type="submit" disabled={busy === "verify-phone"}>{busy === "verify-phone" ? "Verifying…" : "Verify mobile"}</button></form>
              : <button className="button button-outline button-small" type="button" onClick={() => void requestPhoneVerification()} disabled={busy === "phone"}>{busy === "phone" ? "Sending code…" : "Send verification code"}</button>}</>}
        </div>
      </section>
      <section className="admin-card">
        <h2>Sign-in email</h2>
        <p>Current email: <strong>{email}</strong></p>
        <form className="customer-email-form" method="post" onSubmit={changeEmail}>
          <div className="field"><label htmlFor="account-new-email">New email address</label><input id="account-new-email" type="email" autoComplete="email" required maxLength={254} value={newEmail} onChange={event => setNewEmail(event.target.value)} /></div>
          <button className="button button-outline" type="submit" disabled={busy === "email"}>{busy === "email" ? "Sending verification…" : "Request email change"}</button>
        </form>
      </section>
      <section className="admin-card">
        <h2>Change password</h2>
        <form method="post" onSubmit={changePassword}>
          <div className="admin-form">
            <div className="field"><label htmlFor="account-new-password">New password</label><div className="password-input"><input id="account-new-password" name="password" type={passwordVisible ? "text" : "password"} required minLength={8} autoComplete="new-password" /><button type="button" className="password-toggle" aria-label={passwordVisible ? "Hide password" : "Show password"} onClick={() => setPasswordVisible(value => !value)}>{passwordVisible ? "Hide" : "Show"}</button></div></div>
            <div className="field"><label htmlFor="account-confirm-password">Confirm new password</label><div className="password-input"><input id="account-confirm-password" name="confirmPassword" type={confirmPasswordVisible ? "text" : "password"} required minLength={8} autoComplete="new-password" /><button type="button" className="password-toggle" aria-label={confirmPasswordVisible ? "Hide password" : "Show password"} onClick={() => setConfirmPasswordVisible(value => !value)}>{confirmPasswordVisible ? "Hide" : "Show"}</button></div></div>
          </div>
          <button className="button" type="submit" disabled={busy === "password"}>{busy === "password" ? "Updating…" : "Change password"}</button>
        </form>
      </section>
      <section className="admin-card">
        <h2>Saved delivery addresses</h2>
        {addresses.map(address => <div className="account-address" key={address.id}>
          {editingAddress === address.id ? <form method="post" onSubmit={event => void saveAddress(event, address.id)}>
            <AddressFields address={address} />
            <div className="customer-order-actions"><button className="button button-small" type="submit" disabled={busy === `address-${address.id}`}>{busy === `address-${address.id}` ? "Saving…" : "Save address"}</button><button className="button button-outline button-small" type="button" onClick={() => setEditingAddress(null)}>Cancel</button></div>
          </form> : <><div><strong>{address.recipient_name}</strong><br />{address.phone}<br />{[address.line1, address.line2, address.city, address.state, address.postal_code].filter(Boolean).join(", ")}</div><div className="customer-order-actions"><button className="text-button" type="button" onClick={() => setEditingAddress(address.id)}>Edit</button><button className="text-button" type="button" disabled={busy === `delete-address-${address.id}`} onClick={() => void removeAddress(address.id)}>{busy === `delete-address-${address.id}` ? "Removing…" : "Remove"}</button></div></>}
        </div>)}
        {!addresses.length && <p>No saved addresses yet.</p>}
      </section>
      <section className="admin-card">
        <h2>Add a delivery address</h2>
        <form method="post" onSubmit={event => void saveAddress(event)}>
          <AddressFields />
          <button className="button" type="submit" disabled={busy === "address-new"}>{busy === "address-new" ? "Saving…" : "Save address"}</button>
        </form>
      </section>
    </>}
  </div>;
}

function AddressFields({ address }: { address?: Address }) {
  const prefix = address?.id ?? "new";
  return <div className="admin-form">
    <div className="field"><label htmlFor={`${prefix}-name`}>Name</label><input id={`${prefix}-name`} name="name" required maxLength={100} defaultValue={address?.recipient_name ?? ""} autoComplete="name" /></div>
    <div className="field"><label htmlFor={`${prefix}-phone`}>Phone</label><input id={`${prefix}-phone`} name="phone" type="tel" required maxLength={24} defaultValue={address?.phone ?? ""} autoComplete="tel" /></div>
    <div className="field wide"><label htmlFor={`${prefix}-line1`}>Address line 1</label><input id={`${prefix}-line1`} name="line1" required maxLength={300} defaultValue={address?.line1 ?? ""} autoComplete="address-line1" /></div>
    <div className="field wide"><label htmlFor={`${prefix}-line2`}>Address line 2 (optional)</label><input id={`${prefix}-line2`} name="line2" maxLength={300} defaultValue={address?.line2 ?? ""} autoComplete="address-line2" /></div>
    <div className="field"><label htmlFor={`${prefix}-city`}>City</label><input id={`${prefix}-city`} name="city" required maxLength={100} defaultValue={address?.city ?? ""} autoComplete="address-level2" /></div>
    <div className="field"><label htmlFor={`${prefix}-state`}>State</label><input id={`${prefix}-state`} name="state" required maxLength={100} defaultValue={address?.state ?? ""} autoComplete="address-level1" /></div>
    <div className="field"><label htmlFor={`${prefix}-postal`}>PIN code</label><input id={`${prefix}-postal`} name="postal" required maxLength={6} pattern="[0-9]{6}" defaultValue={address?.postal_code ?? ""} autoComplete="postal-code" /></div>
  </div>;
}
