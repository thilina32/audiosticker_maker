import {
  Fredoka,
  Nunito,
  JetBrains_Mono,
  Bangers,
  Anton,
  Permanent_Marker,
  Pacifico,
} from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { SplashLoader } from "@/components/SplashLoader";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["500", "700"],
});

const bangers = Bangers({
  variable: "--font-bangers",
  subsets: ["latin"],
  weight: "400",
});

const anton = Anton({
  variable: "--font-anton",
  subsets: ["latin"],
  weight: "400",
});

const permanentMarker = Permanent_Marker({
  variable: "--font-permanent-marker",
  subsets: ["latin"],
  weight: "400",
});

const pacifico = Pacifico({
  variable: "--font-pacifico",
  subsets: ["latin"],
  weight: "400",
});

export const metadata = {
  metadataBase: new URL("https://audiostickermaker.shandev.app"),
  title: {
    default: "WhatsApp Audio Sticker Maker | 512×512 Animated WebP + WAV",
    template: "%s | WhatsApp Audio Sticker Maker",
  },
  description:
    "Turn videos and images into animated 512×512 WhatsApp WebP stickers with separate WAV audio clips. 100% private in your browser with zero uploads.",
  keywords: [
    "WhatsApp audio sticker maker",
    "WhatsApp sound stickers",
    "animated WebP sticker maker",
    "video to WhatsApp sticker",
    "512x512 WebP converter",
    "WhatsApp sticker gallery",
    "meme sticker maker",
    "WAV audio clip",
    "private browser sticker maker",
  ],
  applicationName: "WhatsApp Audio Sticker Maker",
  authors: [{ name: "ShanDev" }],
  creator: "ShanDev",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://audiostickermaker.shandev.app",
    siteName: "WhatsApp Audio Sticker Maker",
    title: "WhatsApp Audio Sticker Maker — Animated 512×512 WebP + WAV",
    description:
      "Create animated WhatsApp sound stickers (512×512 WebP + separate WAV clip) with meme captions, crop & shape controls, and voice recording. 100% private in your browser with zero uploads.",
  },
  twitter: {
    card: "summary_large_image",
    title: "WhatsApp Audio Sticker Maker — 512×512 WebP + WAV",
    description:
      "Turn videos and images into animated 512×512 WhatsApp WebP stickers with separate WAV audio clips. 100% private in your browser with zero uploads.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  alternates: {
    canonical: "/",
  },
};

const themeInitScript = `(function(){try{var t=localStorage.getItem("audiosticker-theme");if(!t){t=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("data-theme",t)}catch(e){}})();`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${fredoka.variable} ${nunito.variable} ${jetbrainsMono.variable} ${bangers.variable} ${anton.variable} ${permanentMarker.variable} ${pacifico.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full clay-bg-canvas">
        <ThemeProvider>
          <SplashLoader>
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
          </SplashLoader>
        </ThemeProvider>
      </body>
    </html>
  );
}
