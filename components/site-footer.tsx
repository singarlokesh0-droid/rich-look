"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { NewsletterForm } from "@/components/newsletter-form";
import { getSupabase } from "@/lib/supabase";
import { defaultStoreSettings, type StoreSettings } from "@/lib/store-settings";

export function SiteFooter() {
  const [settings, setSettings] = useState(defaultStoreSettings);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    const loadSettings = async () => {
      const { data, error } = await supabase.from("store_settings").select("*").eq("id", true).maybeSingle();
      if (error) { console.error("Could not load footer store settings.", error); return; }
      if (data) setSettings(data as StoreSettings);
    };
    void loadSettings();
    const channel = supabase.channel("store-footer-settings")
      .on("postgres_changes", { event: "*", schema: "public", table: "store_settings" }, () => { void loadSettings(); })
      .subscribe();
    const refreshTimer = window.setInterval(() => { void loadSettings(); }, 20000);
    return () => { window.clearInterval(refreshTimer); void supabase.removeChannel(channel); };
  }, []);

  const officialStoreName = "RICH LOOK MEN'S COLLECTION";
  const footerStoreName = settings.store_name === "RICH LOOK" ? officialStoreName : settings.store_name || officialStoreName;
  return <>
    <section className="newsletter">
      <div className="eyebrow">The RICH LOOK MEN&apos;S COLLECTION edit</div><h2>A better kind of inbox.</h2>
      <p>New arrivals, considered offers and a little inspiration. No noise.</p>
      <NewsletterForm />
    </section>
    <footer className="site-footer"><div className="wrap">
      <div className="footer-grid">
        <div>{settings.store_logo_url ? <Image className="footer-logo-image" src={settings.store_logo_url} alt={footerStoreName} width={170} height={48} unoptimized /> : <div className="footer-brand">{footerStoreName}</div>}<p>Upgrade Your Style. Define Your Look.<br />Thoughtful pieces for every day, made to be worn your way.</p>
          {(settings.contact_email || settings.contact_phone || settings.contact_address) && <div className="footer-contact">{settings.contact_email && <a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a>}{settings.contact_phone && <a href={`tel:${settings.contact_phone.replace(/[^\d+]/g, "")}`}>{settings.contact_phone}</a>}{settings.contact_address && <span>{settings.contact_address}</span>}</div>}
        </div>
        <div><h4>Explore</h4><Link href="/shop">Shop all</Link><Link href="/shop/new-arrivals">New arrivals</Link><Link href="/shop/accessories">Accessories</Link></div>
        <div><h4>Help</h4><Link href="/contact">Contact us</Link><Link href="/returns">Returns & refunds</Link><Link href="/account">My account</Link><Link href="/install">Install our app</Link></div>
        <div><h4>About</h4><Link href="/about">Our story</Link><Link href="/privacy">Privacy policy</Link><Link href="/terms">Terms & conditions</Link></div>
      </div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} RICH LOOK MEN&apos;S COLLECTION. All rights reserved.</span><span>Made for your everyday, everywhere.</span></div>
    </div></footer>
  </>;
}
