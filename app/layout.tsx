import type { Metadata, Viewport } from "next";
import { Rubik } from "next/font/google";

// Rubik: rounded, friendly, familiar from fast-food apps. One family carries every role.
const rubik = Rubik({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-rubik", display: "swap" });
import "./globals.css";

export const metadata: Metadata = {
  title: "Quick Order",
  description: "Pesan kayak di drive-thru: tinggal ngomong, item langsung masuk keranjang.",
  appleWebApp: { capable: true, title: "Quick Order", statusBarStyle: "default" },
  manifest: "/manifest.webmanifest",
  // iOS ignores SVG for the Home Screen icon: it needs a PNG, and it applies its own corner mask.
  icons: { icon: "/icon.svg", apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={rubik.variable}>
      <body>{children}</body>
    </html>
  );
}
