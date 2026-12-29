import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  manifest: "/manifest.json",
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", sizes: "192x192", type: "image/png" }], apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "LifeOS" },
  title: "Personal Life OS",
  description: "AI-д суурилсан хувийн амьдралын удирдлагын систем",
};

export const viewport: Viewport = { themeColor: "#0F1024" };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="mn">
      <body className="min-h-screen antialiased">{children}<script src="/pwa.js" defer /></body>
    </html>
  );
}
