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

/** Applies saved theme + customizer picks before first paint (no flash). */
function ThemeInit() {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `(function(){try{var t=localStorage.getItem('learnhub-theme');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t;}var w=localStorage.getItem('learnhub-width');if(w==='boxed'||w==='fluid'){document.documentElement.dataset.width=w;}var ACC={green:{dark:['#238636','#2ea043','#3fb950'],light:['#1f883d','#1a7f37','#1a7f37']},blue:{dark:['#1f6feb','#388bfd','#58a6ff'],light:['#0969da','#0757ba','#0969da']},purple:{dark:['#8957e5','#a371f7','#bc8cff'],light:['#7c3aed','#6d28d9','#7c3aed']},orange:{dark:['#c25e0e','#e8833c','#f0883e'],light:['#b45309','#92400e','#b45309']},pink:{dark:['#c93a7b','#ec6cb9','#f778ba'],light:['#bf3989','#a1286c','#bf3989']},teal:{dark:['#0d8b7a','#1db9a6','#39c5cf'],light:['#0e7c6b','#0a5f52','#0e7c6b']},red:{dark:['#da3633','#f85149','#ff7b72'],light:['#d1242f','#a40e26','#d1242f']},yellow:{dark:['#9e6a03','#bb8009','#e3b341'],light:['#8a6d00','#6e5700','#8a6d00']},cyan:{dark:['#0b7b94','#11a3c4','#22d3ee'],light:['#057a94','#046a82','#057a94']},lime:{dark:['#4d7c0f','#65a30d','#a3e635'],light:['#3f6212','#35530e','#3f6212']},indigo:{dark:['#5457d6','#6e72f0','#818cf8'],light:['#4749c4','#3a3dc2','#4749c4']}};var a=ACC[localStorage.getItem('learnhub-accent')]||ACC.green;var v=(document.documentElement.dataset.theme==='light'?a.light:a.dark);var s=document.documentElement.style;s.setProperty('--lh-acc',v[0]);s.setProperty('--lh-acc-hover',v[1]);s.setProperty('--lh-acc-bright',v[2]);}catch(e){}})();`,
      }}
    />
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body className="t-page t-text-2 min-h-dvh font-sans antialiased">
        <ThemeInit />
        {children}
      </body>
    </html>
  );
}
