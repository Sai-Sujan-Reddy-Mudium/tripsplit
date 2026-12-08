import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ToastViewport } from "@/components/ui/ToastViewport";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TripSplit — Collaborative Multi-Stop Trip & Expense Planner",
  description:
    "Plan multi-stop group itineraries, manage late joiners and early leavers, track shared expenses deterministically, and compute minimized end-of-trip settlements.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-[var(--background)] text-[var(--foreground)] antialiased`}
      >
        {children}
        <ToastViewport />
      </body>
    </html>
  );
}
