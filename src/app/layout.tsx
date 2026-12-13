import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Noto_Sans_Devanagari } from "next/font/google";
import { LANGUAGE_SCRIPT } from "@/lib/i18n/translate";
import { THEME_SCRIPT } from "@/lib/theme/theme";
import { SkipLink } from "@/features/i18n/skip-link";
import { OfflineSupport } from "@/features/offline/offline-support";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
/** Hindi text: Geist has no Devanagari letters, so the browser takes them from this font. */
const devanagari = Noto_Sans_Devanagari({
  variable: "--font-devanagari",
  subsets: ["devanagari"],
  weight: ["400", "500", "600"],
  preload: false,
});

export const metadata: Metadata = {
  title: "BillProof: receipts to a checked expense report",
  description:
    "Turn a pile of receipts in any language and currency into a checked, finished expense report.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${devanagari.variable} h-full antialiased`}
    >
      <head>
        {/* Sets light or dark before the first paint; see lib/theme. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {/* Sets <html lang> to the saved language before the first paint; see lib/i18n. */}
        <script dangerouslySetInnerHTML={{ __html: LANGUAGE_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <SkipLink />
        <OfflineSupport />
        {children}
      </body>
    </html>
  );
}
