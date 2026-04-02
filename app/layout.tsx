import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import ChatWidget from "@/components/ChatWidget";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Shift Coverage",
  description: "Staff scheduling and coverage management",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} h-full`}>
      <body className="min-h-full text-gray-900 antialiased" style={{ backgroundColor: "#fdf6ee" }}>
        {children}
        <ChatWidget />
      </body>
    </html>
  );
}
