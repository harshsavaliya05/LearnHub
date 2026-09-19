import "@fontsource/mona-sans/400.css";
import "@fontsource/mona-sans/500.css";
import "@fontsource/mona-sans/600.css";
import "@fontsource/mona-sans/700.css";
import "@fontsource/mona-sans/800.css";

import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LearnHub — Sign in",
  description:
    "Sign in to LearnHub. Interns continue with GitHub; HR and admin staff sign in with their work email.",
  applicationName: "LearnHub",
};

export const viewport: Viewport = {
  themeColor: "#0d1117",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-dvh bg-[#0d1117] font-sans text-[#c9d1d9] antialiased">
        {children}
      </body>
    </html>
  );
}