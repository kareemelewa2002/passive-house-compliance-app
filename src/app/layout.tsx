import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Passive House Compliance Engine",
  description: "Building Energy Modeler — BSc 2026",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full overflow-y-auto bg-[#0d1520] font-sans text-slate-200 antialiased">
        {children}
      </body>
    </html>
  );
}
