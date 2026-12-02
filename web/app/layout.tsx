import type { Metadata } from "next";
import { Geist, Geist_Mono, Space_Grotesk, Space_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const display = Space_Grotesk({ variable: "--font-display", subsets: ["latin"], weight: ["300", "400", "500", "600", "700"] });
const readout = Space_Mono({ variable: "--font-readout", subsets: ["latin"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: "AfterKey",
  description: "A quantum-safe wallet that thinks before it signs",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${display.variable} ${readout.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
