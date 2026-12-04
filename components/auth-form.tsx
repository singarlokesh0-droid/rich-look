"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { getSupabase } from "@/lib/supabase";
import { normalizePhone } from "@/lib/phone";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNote("");
    const form = new FormData(event.currentTarget);
    const emailOrPhone = String(form.get("emailOrPhone") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    const phone = normalizePhone(String(form.get("phone") ?? ""));
    if (mode === "register") {
      if (name.length < 1 || name.length > 100) {
        setError("Enter your full name using 1 to 100 characters.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailOrPhone)) {
        setError("Enter a valid email address.");
        return;
      }
      if (!phone) {
        setError("Enter a valid mobile number with its country code, such as +91 9876543210.");
        return;
      }
      if (password.length < 8) {
        setError("Choose a password with at least 8 characters.");
        return;
      }
      if (password !== String(form.get("confirmPassword") ?? "")) {
        setError("Your passwords do not match.");
        return;
      }
    } else if (!password) {
      setError("Enter your password.");
      return;
    } else if (emailOrPhone.includes("@")) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailOrPhone)) {
        setError("Enter a valid email address or a verified mobile number with country code.");
        return;
      }
    } else if (!normalizePhone(emailOrPhone)) {
      setError("Enter a valid email address or a verified mobile number with country code.");
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      setError("Secure account access requires Supabase settings in .env.local.");
      return;
    }
    setBusy(true);
    try {
      const signIn = async () => {
        if (emailOrPhone.includes("@")) return supabase.auth.signInWithPassword({ email: emailOrPhone, password });
        const mobile = normalizePhone(emailOrPhone);
        if (!mobile) throw new Error("Enter a valid email address or verified mobile number.");
        return supabase.auth.signInWithPassword({ phone: mobile, password });
      };
      const result = mode === "register"
        ? await supabase.auth.signUp({
          email: emailOrPhone,
          password,
          options: {
            data: { full_name: name, phone },
            emailRedirectTo: `${window.location.origin}/account`
          }
        })
        : await signIn();
      if (result.error) throw result.error;
      if (mode === "register" && !result.data.session) {
        setNote("Check your email to confirm your new account before signing in.");
      } else {
        const next = new URLSearchParams(window.location.search).get("next");
        router.replace(next === "/checkout" ? "/checkout" : "/account");
      }
    } catch {
      setError(mode === "login"
        ? "Sign-in failed. Check your details or request a password reset."
        : "We couldn't create the account with those details. Check them or sign in if you may already have an account.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="customer-auth-form" method="post" onSubmit={submit} noValidate>
    <div className="eyebrow">RICH LOOK account</div>
    <h1>{mode === "login" ? "Welcome back." : "Create your account."}</h1>
    <p className="auth-intro">{mode === "login" ? "Sign in to pick up where you left off." : "A considered wardrobe, with everything in one place."}</p>
    {error && <div className="notice error" role="alert">{error}</div>}
    {note && <div className="notice" role="status">{note}</div>}
    {mode === "register" && <>
      <div className="field">
        <label htmlFor="name">Full name</label>
        <input id="name" name="name" required autoComplete="name" maxLength={100} />
      </div>
      <div className="field">
        <label htmlFor="phone">Mobile number</label>
        <input id="phone" name="phone" type="tel" required autoComplete="tel" placeholder="+91 9876543210" aria-describedby="phone-help" />
        <small id="phone-help" className="field-help">Include your country code. Verify it from your account to enable mobile sign-in.</small>
      </div>
    </>}
    <div className="field">
      <label htmlFor="emailOrPhone">{mode === "register" ? "Email address" : "Email or verified mobile"}</label>
      <input id="emailOrPhone" name="emailOrPhone" type={mode === "register" ? "email" : "text"} required maxLength={254} autoComplete={mode === "register" ? "email" : "username"} placeholder={mode === "login" ? "Email or +91 9876543210" : "you@example.com"} />
    </div>
    <div className="field">
      <label htmlFor="password">Password</label>
      <div className="password-input">
        <input id="password" name="password" type={showPassword ? "text" : "password"} required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} />
        <button type="button" className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
      </div>
    </div>
    {mode === "register" && <div className="field">
      <label htmlFor="confirmPassword">Confirm password</label>
      <div className="password-input">
        <input id="confirmPassword" name="confirmPassword" type={showConfirmPassword ? "text" : "password"} required minLength={8} autoComplete="new-password" />
        <button type="button" className="password-toggle" aria-label={showConfirmPassword ? "Hide confirmation password" : "Show confirmation password"} onClick={() => setShowConfirmPassword(value => !value)}>{showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
      </div>
    </div>}
    {mode === "login" && <div className="auth-forgot"><Link className="text-link" href="/forgot-password">Forgot password?</Link></div>}
    <button className="button auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in securely" : "Create account"}</button>
  </form>;
}
