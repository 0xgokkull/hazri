import type { Metadata, Viewport } from "next";
import { Baloo_2, Mukta } from "next/font/google";
import "./globals.css";

const baloo = Baloo_2({ variable: "--font-baloo", subsets: ["latin", "devanagari"], weight: ["600", "700", "800"] });
const mukta = Mukta({ variable: "--font-body", subsets: ["latin", "devanagari"], weight: ["400", "500", "700"] });

const description =
  "A voice wage passbook for India's daily-wage workers. Speak your day in Hindi, Marathi or Bhojpuri; Hazri reads it back, tracks what each contractor owes, and makes a dated record.";
// Vercel sets this automatically; locally the relative URLs resolve against localhost.
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "Hazri — voice wage passbook", template: "%s · Hazri" },
  description,
  applicationName: "Hazri",
  keywords: ["daily wage", "wage theft", "voice app", "construction workers", "Hindi", "Marathi", "Bhojpuri", "passbook", "PWA", "India"],
  category: "productivity",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "Hazri", title: "Hazri — speak your day, know what you are owed", description, url: "/", locale: "hi_IN", alternateLocale: ["mr_IN", "en_IN"] },
  twitter: { card: "summary_large_image", title: "Hazri — voice wage passbook", description },
  appleWebApp: { capable: true, title: "Hazri", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#F5B800", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="hi" className={`${baloo.variable} ${mukta.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html: `if('serviceWorker' in navigator && location.hostname!=='localhost'){navigator.serviceWorker.register('/sw.js')}`,
          }}
        />
      </body>
    </html>
  );
}
