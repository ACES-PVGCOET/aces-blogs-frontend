import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { Anton, Merriweather, Courier_Prime } from "next/font/google";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import WelcomePreviewModal from "@/components/WelcomePreviewModal";
import { AuthProvider } from "@/context/AuthContext";
import "./globals.css";

const anton = Anton({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-heading-family",
  display: "swap",
});

const merriweather = Merriweather({
  subsets: ["latin"],
  weight: ["300", "400", "700", "900"],
  variable: "--font-body-family",
  display: "swap",
});

const courierPrime = Courier_Prime({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-mono-family",
  display: "swap",
});

// Theme is read from the request cookie on the server, so routes render at request time.
export const instant = false;

export const metadata: Metadata = {
  title: "Student tech blog · By ACES, PVGCOET",
  description:
    "Blog ACES is run by the Association of Computer Engineering Students. Write about what you've built, debugged or learned.",
  icons: {
    icon: [
      {
        url: "/aces-blog-light-layered.svg",
        type: "image/svg+xml",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/aces-blog-dark-layered.svg",
        type: "image/svg+xml",
        media: "(prefers-color-scheme: dark)",
      },
    ],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Render the theme on the server so no inline <script> is needed in <head>.
  const theme = (await cookies()).get("aces_theme")?.value === "dark" ? "dark" : "light";

  return (
    <html
      lang="en"
      data-theme={theme}
      className={`${anton.variable} ${merriweather.variable} ${courierPrime.variable}`}
      suppressHydrationWarning
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-body)] antialiased flex flex-col selection:bg-[var(--text-main)] selection:text-[var(--bg-canvas)]"
      >
        <AuthProvider>
          <WelcomePreviewModal />
          <Suspense fallback={<div className="h-20 bg-[var(--bg-card)] navbar-frame" />}>
            <Navbar initialTheme={theme} />
          </Suspense>
          <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
            {children}
          </main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
