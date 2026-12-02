import type { Metadata, Viewport } from "next";
import { Space_Grotesk } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const DESCRIPTION =
  "Munerate is a financial rail for machines that work. It turns telemetry from GPUs, data centres and robots into data that lenders, insurers and investors can price, places the financing, and instructs settlement. Not a bank, not an insurer.";

export const metadata: Metadata = {
  title: "munerate — Finance for intelligence",
  description: DESCRIPTION,
  metadataBase: new URL("https://munerate.com"),
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: "munerate — Finance for intelligence",
    description: DESCRIPTION,
    type: "website",
    siteName: "munerate",
  },
};

export const viewport: Viewport = {
  themeColor: "#071220",
  colorScheme: "dark light",
};

// Dark (the engraver's plate) is the default; "light" is remembered if chosen.
// Applied before first paint so there is no flash.
const THEME_SCRIPT = `try{if(localStorage.getItem("munerate-theme")!=="light")document.documentElement.dataset.theme="dark"}catch(e){document.documentElement.dataset.theme="dark"}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={spaceGrotesk.variable} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
