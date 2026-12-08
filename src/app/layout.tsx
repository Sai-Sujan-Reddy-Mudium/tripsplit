import type { Metadata } from "next";
import { ToastViewport } from "@/components/ui/ToastViewport";
import "./globals.css";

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
      <body className="min-h-screen bg-[var(--background)] text-[var(--foreground)] antialiased">
        {children}
        <ToastViewport />
      </body>
    </html>
  );
}
