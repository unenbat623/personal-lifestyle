import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Personal Life OS",
  description: "AI-д суурилсан хувийн амьдралын удирдлагын систем",
  icons: {
    icon: "/icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="mn">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
