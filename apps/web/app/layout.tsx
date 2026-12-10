import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KnowBase AI",
  description: "AI-powered knowledge base and customer support",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
