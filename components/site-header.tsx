"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { ChevronDown, Heart, Menu, Search, ShoppingBag, UserRound, X } from "lucide-react";
import { products, shopCategories } from "@/lib/products";
import { useStore } from "@/components/store-provider";
import { getSupabase } from "@/lib/supabase";
import { defaultStoreSettings, type StoreSettings } from "@/lib/store-settings";
import type { AnnouncementRecord } from "@/lib/announcements";

export function SiteHeader() {
  const router = useRouter();
  const { count, wishlist } = useStore();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [inventory, setInventory] = useState(products);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [storeSettings, setStoreSettings] = useState(defaultStoreSettings);
  const clothingCategories = shopCategories.filter(category => category.group === "Clothing");
  const officialStoreName = "RICH LOOK MEN'S COLLECTION";
  const headerStoreName = storeSettings.store_name === "RICH LOOK" ? officialStoreName : storeSettings.store_name || officialStoreName;
  const accessoryCategories = shopCategories.filter(category => category.group === "Accessories");
  const navigateToAccount = async (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const supabase = getSupabase();
    if (!supabase) {
      router.push("/account");
      return;
    }

    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error) throw error;
      router.push(user ? "/account" : "/login?next=%2Faccount");
    } catch (error) {
      console.error("Could not verify account sign-in status.", error);
      router.push("/account");
    }
  };
  const matches = useMemo(() => query.trim()
    ? inventory.filter(product => `${product.name} ${product.category} ${product.brand}`.toLowerCase().includes(query.toLowerCase())).slice(0, 4)
    : [], [inventory, query]);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    const loadAnnouncements = async () => {
      const { data, error } = await supabase.from("announcements").select("id,message,announcement_type,priority,active,starts_at,ends_at,created_at").eq("active", true).order("priority", { ascending: false }).order("created_at", { ascending: false });
      if (error) { console.error("Could not load store announcements.", error); return; }
      const now = Date.now();
      const current = (data ?? []).filter(item =>
        (!item.starts_at || new Date(item.starts_at).getTime() <= now) &&
        (!item.ends_at || new Date(item.ends_at).getTime() >= now)
      );
      setAnnouncements(current as AnnouncementRecord[]);
    };
    const loadStoreSettings = async () => {
      const { data, error } = await supabase.from("store_settings").select("*").eq("id", true).maybeSingle();
      if (error) { console.error("Could not load store settings.", error); return; }
      if (data) setStoreSettings(data as StoreSettings);
    };
    void loadAnnouncements();
    void loadStoreSettings();
    const refreshTimer = window.setInterval(() => { void loadAnnouncements(); void loadStoreSettings(); }, 20000);
    void supabase.from("products").select("*").eq("active", true).then(({ data, error }) => {
      if (error) { console.error("Could not load search inventory.", error); return; }
      import("@/lib/product-mapping").then(({ mapDatabaseProduct }) => setInventory((data ?? []).map(row => mapDatabaseProduct(row as Parameters<typeof mapDatabaseProduct>[0]))));
    });
    const channel = supabase.channel("store-public-settings")
      .on("postgres_changes", { event: "*", schema: "public", table: "announcements" }, () => { void loadAnnouncements(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "store_settings" }, () => { void loadStoreSettings(); })
      .subscribe();
    return () => { window.clearInterval(refreshTimer); void supabase.removeChannel(channel); };
  }, []);
  const announcementDuration = `${Math.max(24, Math.min(80, announcements.reduce((total, item) => total + item.message.length, 0) * 0.22))}s`;
  return <>
    {storeSettings.announcement_bar_enabled && announcements.length > 0 && <div className="announcement" role="region" aria-label="Store announcements" tabIndex={0}>
      <span className="sr-only">{announcements.map(item => item.message).join(". ")}</span>
      <div className="announcement-viewport" aria-hidden="true">
        <div className="announcement-track" style={{ animationDuration: announcementDuration }}>
          {[0, 1].map(group => <div className="announcement-group" key={group}>{announcements.map(item => <span className="announcement-item" key={`${group}-${item.id}`}>{item.message}<span className="announcement-separator">✦</span></span>)}</div>)}
        </div>
      </div>
    </div>}
    <header className="site-header">
      <div className="wrap header-main">
        <button className="menu-toggle" onClick={() => setOpen(!open)} aria-label="Toggle navigation">{open ? <X size={20} /> : <Menu size={20} />}</button>
        <nav className={`nav-links ${open ? "open" : ""}`}>
          <Link href="/shop">Shop all</Link>
          <Link href="/shop/new-arrivals">New arrivals</Link>
          <details className="nav-category">
            <summary>Clothing <ChevronDown size={12} /></summary>
            <div className="nav-dropdown" aria-label="Clothing categories">
              <Link href="/shop/mens-clothing">Shop all clothing</Link>
              {clothingCategories.map(category => <Link href={`/shop/${category.slug}`} key={category.slug}>{category.name}</Link>)}
            </div>
          </details>
          <details className="nav-category">
            <summary>Accessories <ChevronDown size={12} /></summary>
            <div className="nav-dropdown" aria-label="Accessory categories">
              <Link href="/shop/accessories">Shop all accessories</Link>
              {accessoryCategories.map(category => <Link href={`/shop/${category.slug}`} key={category.slug}>{category.name}</Link>)}
            </div>
          </details>
          <Link className="mobile-account-link" href="/account" onClick={navigateToAccount}>Account</Link>
        </nav>
        <Link className="brand" href="/" aria-label={`${headerStoreName} home`}>{storeSettings.store_logo_url ? <Image className="brand-logo-image" src={storeSettings.store_logo_url} alt={headerStoreName} width={170} height={48} unoptimized /> : <span>{headerStoreName}</span>}<small>MODERN WARDROBE</small></Link>
        <div className="header-actions">
          <div className="search-wrap">
            <label className={`header-search ${searchOpen ? "search-open" : ""}`} onClick={() => setSearchOpen(true)}><Search size={16} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search" aria-label="Search products" /></label>
            {matches.length > 0 && <div className="search-results">{matches.map(item => <Link onClick={() => setQuery("")} key={item.id} href={`/product/${item.slug}`}><img src={item.images[0]} alt="" /><span>{item.name}<br /><small>₹{item.price.toLocaleString("en-IN")}</small></span></Link>)}</div>}
          </div>
          <Link className="login-link" href="/account"><UserRound size={18} /></Link>
          <Link className="icon-btn" href="/wishlist" aria-label="Wishlist"><Heart size={18} />{wishlist.length > 0 && <span className="count">{wishlist.length}</span>}</Link>
          <Link className="icon-btn" href="/cart" aria-label="Shopping bag"><ShoppingBag size={18} />{count > 0 && <span className="count">{count}</span>}</Link>
        </div>
      </div>
    </header>
    <nav className="mobile-bottom">
      <Link href="/"><span>⌂</span>Home</Link>
      <Link href="/shop"><span>◫</span>Shop</Link>
      <Link href="/wishlist"><Heart size={16} />Saved</Link>
      <Link href="/cart"><ShoppingBag size={16} />Bag {count > 0 && `(${count})`}</Link>
      <Link href="/account" onClick={navigateToAccount}><UserRound size={16} />Account</Link>
    </nav>
  </>;
}
