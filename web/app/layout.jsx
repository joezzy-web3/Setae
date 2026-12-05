import "./globals.css";
import Link from "next/link";

export const metadata = {
  title: "Tailproof - which Solana launch signals hold up",
  description: "Tailproof tests popular token-launch signals on real Solana launches with CoinGecko data, and grades itself in public on Solana.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-preset="zen">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;600&family=Zen+Kaku+Gothic+New:wght@400;500;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen bg-paper text-ink">
        <header className="mx-auto flex max-w-6xl items-baseline justify-between px-6 pt-6 md:px-10">
          <Link href="/" className="font-display text-lg no-underline hover:text-moss">Tailproof</Link>
          <nav className="flex gap-6 text-sm text-quiet">
            <Link href="/study" className="no-underline hover:text-moss">Study</Link>
            <Link href="/forward" className="no-underline hover:text-moss">Forward test</Link>
            <a href="https://github.com/joezzy-web3/tailproof" className="no-underline hover:text-moss">Code</a>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-6 md:px-10">{children}</main>
        <footer className="mx-auto mt-24 flex max-w-6xl flex-wrap justify-between gap-4 px-6 pb-10 md:px-10">
          <span className="label">Data by Coingecko API</span>
          <span className="label">Long Tail · Solana · @joezzyweb3</span>
        </footer>
      </body>
    </html>
  );
}
