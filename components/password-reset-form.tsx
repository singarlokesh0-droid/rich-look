"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const supabase = getSupabase();
    if (!supabase) {
      setError("Password recovery requires Supabase settings in .env.local.");
      return;
    }
    setBusy(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`
      });
      if (resetError) throw resetError;
      setSent(true);
    } catch {
      setError("We couldn't process that request right now. If the address belongs to an account, a reset link will be sent when available. Please try again later.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="customer-auth-form" method="post" onSubmit={submit}>
    <div className="eyebrow">Account security</div>
    <h1>Reset your password.</h1>
    <p className="auth-intro">We’ll send a secure reset link to the email address on your account.</p>
    {error && <div className="notice error" role="alert">{error}</div>}
    {sent ? <div className="notice" role="status">If an account matches that email, a password reset link is on its way. Check your inbox.</div> : <>
      <div className="field">
        <label htmlFor="reset-email">Email address</label>
        <input id="reset-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} />
      </div>
      <button className="button auth-submit" type="submit" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
    </>}
    <p className="auth-back"><Link className="text-link" href="/login">Back to sign in</Link></p>
  </form>;
}

export function ResetPasswordForm() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setError("Password recovery requires Supabase settings in .env.local.");
      return;
    }
    let active = true;
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError("This reset link is invalid or has expired. Request a new one.");
      else if (data.session) setReady(true);
      else setError("This reset link is invalid or has expired. Request a new one.");
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && event === "PASSWORD_RECOVERY" && session) {
        setError("");
        setReady(true);
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNote("");
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    if (password !== String(form.get("confirmPassword") ?? "")) {
      setError("Your passwords do not match.");
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setError("Password recovery requires Supabase settings in .env.local.");
      return;
    }
    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setNote("Your password has been updated.");
      window.setTimeout(() => router.replace("/account"), 1200);
    } catch {
      setError("Could not update your password. Request a new reset link and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="customer-auth-form" method="post" onSubmit={submit}>
    <div className="eyebrow">Account security</div>
    <h1>Choose a new password.</h1>
    <p className="auth-intro">Use at least 8 characters to secure your account.</p>
    {error && <div className="notice error" role="alert">{error}</div>}
    {note && <div className="notice" role="status">{note}</div>}
    {ready && <>
      <div className="field">
        <label htmlFor="new-password">New password</label>
        <div className="password-input">
          <input id="new-password" name="password" type={showPassword ? "text" : "password"} required minLength={8} autoComplete="new-password" />
          <button type="button" className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </div>
      </div>
      <div className="field">
        <label htmlFor="confirm-new-password">Confirm new password</label>
        <div className="password-input">
          <input id="confirm-new-password" name="confirmPassword" type={showConfirmPassword ? "text" : "password"} required minLength={8} autoComplete="new-password" />
          <button type="button" className="password-toggle" aria-label={showConfirmPassword ? "Hide confirmation password" : "Show confirmation password"} onClick={() => setShowConfirmPassword(value => !value)}>{showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </div>
      </div>
      <button className="button auth-submit" type="submit" disabled={busy}>{busy ? "Updating…" : "Update password"}</button>
    </>}
    {!ready && !error && <p role="status">Checking your secure reset link…</p>}
    {error && !ready && <p className="auth-back"><Link className="text-link" href="/forgot-password">Request another link</Link></p>}
  </form>;
}
