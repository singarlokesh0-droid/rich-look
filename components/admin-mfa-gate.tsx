"use client";

import Image from "next/image";
import { FormEvent, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

function getErrorMessage(reason: unknown, fallback: string) {
  if (reason instanceof Error) return reason.message;
  if (typeof reason === "object" && reason !== null && "message" in reason && typeof reason.message === "string") {
    return reason.message;
  }
  return fallback;
}

export function AdminMfaGate({ client, onVerified }: { client: SupabaseClient; onVerified: () => Promise<void> }) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [factorId, setFactorId] = useState("");
  const [pendingFactorId, setPendingFactorId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");

  useEffect(() => {
    let active = true;
    async function loadFactors() {
      try {
        const { data, error: factorError } = await client.auth.mfa.listFactors();
        if (factorError) throw factorError;
        const verified = data.totp.find(factor => factor.status === "verified");
        const pending = data.all.find(factor => factor.factor_type === "totp" && factor.status === "unverified");
        if (active) {
          setFactorId(verified?.id ?? "");
          setPendingFactorId(pending?.id ?? "");
        }
      } catch (reason) {
        if (active) setError(getErrorMessage(reason, "Could not load administrator authentication factors. Check the Supabase MFA configuration."));
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadFactors();
    return () => { active = false; };
  }, [client]);

  async function beginEnrollment() {
    setBusy(true);
    setError("");
    try {
      if (pendingFactorId) {
        const { error: removeError } = await client.auth.mfa.unenroll({ factorId: pendingFactorId });
        if (removeError) throw removeError;
      }
      const { data, error: enrollError } = await client.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "RICH LOOK MEN'S COLLECTION Admin"
      });
      if (enrollError) throw enrollError;
      setFactorId(data.id);
      setPendingFactorId("");
      setQrCode(data.totp.qr_code);
      setSecret(data.totp.secret);
    } catch (reason) {
      setError(getErrorMessage(reason, "Authenticator setup failed. Confirm that TOTP MFA is enabled in Supabase Auth and try again."));
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the six-digit code from your authenticator app.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { data: challenge, error: challengeError } = await client.auth.mfa.challenge({ factorId });
      if (challengeError) throw challengeError;
      const { error: verifyError } = await client.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code
      });
      if (verifyError) throw verifyError;
      const { data: assurance, error: assuranceError } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError) throw assuranceError;
      if (assurance.currentLevel !== "aal2") throw new Error("The administrator session did not reach AAL2.");
      setSecret("");
      setQrCode("");
      await onVerified();
    } catch (reason) {
      setError(getErrorMessage(reason, "That code could not be verified. Check the code and try again."));
    } finally {
      setBusy(false);
    }
  }

  return <main className="page-shell wrap">
    <section className="form-card" aria-labelledby="admin-mfa-title">
      <div className="eyebrow">Protected administrator access</div>
      <h1 id="admin-mfa-title">{factorId && !qrCode ? "Verify your identity." : "Secure your admin account."}</h1>
      {loading ? <p>Checking authenticator setup…</p> : <>
        <p>{factorId && !qrCode
          ? "Enter the current code from your registered authenticator app."
          : "Set up a TOTP authenticator app. Admin access stays locked until setup is verified."}</p>
        {error && <div className="notice error" role="alert">{error}</div>}
        {!factorId && !qrCode && <button className="button" type="button" disabled={busy} onClick={() => void beginEnrollment()}>
          {busy ? "Preparing…" : "Set up authenticator"}
        </button>}
        {qrCode && <div className="field">
          <Image src={qrCode} alt="Scan this QR code with an authenticator app" width={220} height={220} unoptimized />
          <p>Or enter this setup key manually:</p>
          <code>{secret}</code>
        </div>}
        {factorId && <form onSubmit={verifyCode}>
          <div className="field">
            <label htmlFor="admin-mfa-code">Authenticator code</label>
            <input id="admin-mfa-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} required />
          </div>
          <button className="button" type="submit" disabled={busy}>{busy ? "Verifying…" : "Verify and continue"}</button>
        </form>}
      </>}
    </section>
  </main>;
}
