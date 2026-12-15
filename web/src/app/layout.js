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
  title: "WhatsApp Audio Sticker Maker — WebP & WAV Local Studio",
  description:
    "Turn short videos into WhatsApp sound stickers as an animated 512×512 WebP plus a separate WAV audio clip — 100% locally in your browser with zero uploads.",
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
