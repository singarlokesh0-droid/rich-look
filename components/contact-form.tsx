"use client";

import { FormEvent, useState } from "react";
import { getSupabase } from "@/lib/supabase";

export function ContactForm() {
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setNotice(""); setError("");
    const form = event.currentTarget;
    const supabase = getSupabase();
    if (!supabase) { setError("Contact form is unavailable until the store database is configured."); return; }
    setBusy(true);
    const data = new FormData(form);
    const { error: sendError } = await supabase.from("contact_messages").insert({
      name: String(data.get("name")), email: String(data.get("email")), message: String(data.get("message"))
    });
    setBusy(false);
    if (sendError) setError(sendError.message);
    else { setNotice("Thank you. Your message has been received."); form.reset(); }
  }
  return <form className="form-card" onSubmit={submit}><h2>Send us a note</h2>{error && <div className="notice error">{error}</div>}{notice && <div className="notice">{notice}</div>}
    <div className="field"><label>Name</label><input name="name" required maxLength={100} /></div>
    <div className="field"><label>Email</label><input name="email" type="email" required maxLength={254} /></div>
    <div className="field"><label>How can we help?</label><textarea name="message" rows={5} required maxLength={3000} /></div>
    <button className="button" disabled={busy}>{busy ? "Sending…" : "Send message"}</button>
  </form>;
}
