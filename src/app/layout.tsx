import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "react-hot-toast";
import "./globals.css";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import { SITE_URL } from "@/lib/seo";
import { AskProvider } from "@/components/ask";
import { ActivityOverlay } from "@/components/activity-overlay";
import { Pwa } from "@/components/pwa";

// One typeface for the whole site: Michelangelus, in four styles.
const michelangelus = localFont({
  variable: "--font-michelangelus",
  display: "swap",
  fallback: ["Georgia", "serif"],
  src: [
    { path: "./fonts/Michelangelus-Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/Michelangelus-Italic.ttf", weight: "400", style: "italic" },
    { path: "./fonts/Michelangelus-Bold.ttf", weight: "700", style: "normal" },
    { path: "./fonts/Michelangelus-BoldItalic.ttf", weight: "700", style: "italic" },
  ],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Clarriva — Run your school with clarity", template: "%s | Clarriva" },
  description:
    "Nigeria's school management platform. Manage students, results, fees, CBT exams, attendance, and timetables in one place. Built for Nigerian schools. Exams keep working when the internet drops.",
  applicationName: "Clarriva",
  appleWebApp: { capable: true, title: "Clarriva", statusBarStyle: "default" },
  keywords: ["school management software Nigeria", "CBT exams", "school fees", "report cards", "student results", "attendance", "Nigerian secondary schools"],
  openGraph: { type: "website", siteName: "Clarriva", locale: "en_NG" },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#14145A" };

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: "Clarriva", url: SITE_URL, logo: `${SITE_URL}/apple-icon` },
    {
      "@type": "SoftwareApplication", name: "Clarriva", applicationCategory: "EducationalApplication", operatingSystem: "Web",
      description: "School management for Nigerian secondary schools: students, results, fees, CBT exams, attendance and timetables.",
      url: SITE_URL, publisher: { "@id": `${SITE_URL}/#org` },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA).replace(/</g, "\\u003c") }} />
      </head>
      <body className={`${michelangelus.variable} antialiased`} suppressHydrationWarning>
        <AskProvider>{children}</AskProvider>
        <ActivityOverlay />
        <Pwa />
        <Toaster position="top-right" toastOptions={{ duration: 5000, style: { fontSize: '14px', maxWidth: '420px' } }} />
      </body>
    </html>
  );
}
