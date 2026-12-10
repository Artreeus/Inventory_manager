import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { ThemeProvider } from "@/components/theme/theme-provider";
import "./globals.css";
import "./fonts/fonts.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const baseUrl = process.env.APP_URL || "https://ict-ams-psi.vercel.app";
  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: t("title"),
      template: `%s · ICT-AMS`,
    },
    description: t("description"),
    applicationName: "ICT-AMS",
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#0c1220",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();

  // The pre-paint script changes only the root theme class and data attribute.
  const themeBootstrapScript = `(() => {
    let mode;
    try { mode = localStorage.getItem('ictams_theme'); } catch {}
    const dark = mode === 'dark' || (mode !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const root = document.documentElement;
    root.classList.toggle('dark', dark);
    root.dataset.theme = dark ? 'dark' : 'light';
  })();`;

  return (
    <html
      lang={locale}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className="app-fonts h-full antialiased"
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body className="min-h-full">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <ThemeProvider>{children}</ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
