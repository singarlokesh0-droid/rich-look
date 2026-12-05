import type { Metadata } from "next";
import Image from "next/image";
import { Download, Share } from "lucide-react";
import { SiteFrame } from "@/components/site-frame";

export const metadata: Metadata = {
  title: "Install the shopping app | RICH LOOK MEN'S COLLECTION",
  description: "Install the RICH LOOK MEN'S COLLECTION shopping app on Android or iPhone.",
};

export default function InstallPage() {
  return <SiteFrame>
    <main className="page-shell install-page">
      <div className="wrap">
        <div className="install-intro">
          <Image src="/icon-192.png" width={88} height={88} alt="RICH LOOK app icon" />
          <div className="eyebrow">Your store, one tap away</div>
          <h1 className="page-title">Install the RICH LOOK app</h1>
          <p>Get a convenient, app-like shopping experience from your home screen. Your account and checkout stay protected and require an internet connection.</p>
        </div>
        <div className="install-platforms">
          <section className="install-card">
            <div className="install-card-icon"><Download size={20} aria-hidden="true" /></div>
            <h2>Android</h2>
            <ol>
              <li>Open this website in <strong>Chrome</strong>.</li>
              <li>Tap the browser menu <strong>⋮</strong>.</li>
              <li>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>, then confirm.</li>
            </ol>
          </section>
          <section className="install-card">
            <div className="install-card-icon"><Share size={20} aria-hidden="true" /></div>
            <h2>iPhone or iPad</h2>
            <ol>
              <li>Open this website in <strong>Safari</strong>.</li>
              <li>Tap the <strong>Share</strong> button.</li>
              <li>Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
            </ol>
            <p className="install-note">iPhone installation is available through Safari’s Share menu.</p>
          </section>
        </div>
      </div>
    </main>
  </SiteFrame>;
}
