"use client";

import { FormEvent, useState } from "react";
import { getSupabase } from "@/lib/supabase";

export function NewsletterForm() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(""); setError("");
    const form = event.currentTarget;
    const supabase = getSupabase();
    if (!supabase) { setError("Newsletter sign-up is currently unavailable."); return; }
    setBusy(true);
    const email = String(new FormData(form).get("email")).trim().toLowerCase();
    const { error: saveError } = await supabase.from("newsletter_subscribers").insert({ email });
    setBusy(false);
    if (saveError?.code === "23505") setMessage("You’re already on the list. Thank you.");
    else if (saveError) setError(saveError.message);
    else { setMessage("You’re on the list. Thank you."); form.reset(); }
  }
  return <><form className="newsletter-form" onSubmit={submit}><input type="email" name="email" placeholder="Your email address" aria-label="Email address" required /><button type="submit" disabled={busy}>{busy ? "Joining…" : "Sign me up"}</button></form>{(message || error) && <p role="status">{error || message}</p>}</>;
}
