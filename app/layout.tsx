import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./rails.css";
import "./home.css";
import "./collections.css";
import "./admin-products.css";
import "./announcement.css";
import "./shopping.css";
import "./auth-account.css";
import "./pwa.css";
import { StoreFeedback, StoreProvider } from "@/components/store-provider";
import { PwaClient } from "@/components/pwa-client";

export const metadata: Metadata = {
  title: "RICH LOOK MEN'S COLLECTION — Upgrade Your Style. Define Your Look.",
  description: "Discover considered essentials, modern menswear and accessories at RICH LOOK MEN'S COLLECTION.",
  applicationName: "RICH LOOK MEN'S COLLECTION",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.png", type: "image/png", sizes: "64x64" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icon.svg", type: "image/svg+xml", sizes: "any" }
    ],
    apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "180x180" }],
  },
  appleWebApp: {
    capable: true,
    title: "RICH LOOK MEN'S COLLECTION",
    statusBarStyle: "default",
  },
  openGraph: {
    title: "RICH LOOK MEN'S COLLECTION — Upgrade Your Style. Define Your Look.",
    description: "Discover considered essentials, modern menswear and accessories.",
    type: "website",
    images: ["https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=85"]
  },
  twitter: { card: "summary_large_image", title: "RICH LOOK MEN'S COLLECTION", description: "Upgrade Your Style. Define Your Look." }
};

export const viewport: Viewport = {
  themeColor: "#181915",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><StoreProvider><PwaClient /><StoreFeedback />{children}</StoreProvider></body></html>;
}
