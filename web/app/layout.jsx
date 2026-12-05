import "./globals.css";
import Link from "next/link";

export const metadata = {
  title: "Setae - which Solana launch signals hold up",
  description: "Setae tests popular token-launch signals on real Solana launches with CoinGecko data, and grades itself in public on Solana.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-preset="zine">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Special+Elite&family=Courier+Prime:wght@400;700&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen bg-paper text-ink">
        <header className="mx-auto flex max-w-6xl items-baseline justify-between px-6 pt-6 md:px-10">
          <Link href="/" className="font-display text-lg no-underline hover:text-stamp">Setae</Link>
          <nav className="flex flex-wrap justify-end gap-x-5 gap-y-1 text-sm text-quiet">
            <Link href="/read" className="no-underline hover:text-stamp">Read a launch</Link>
            <Link href="/study" className="no-underline hover:text-stamp">Study</Link>
            <Link href="/forward" className="no-underline hover:text-stamp">Forward test</Link>
            <Link href="/watch" className="no-underline hover:text-stamp">Watcher</Link>
            <Link href="/peg" className="no-underline hover:text-stamp">Peg watch</Link>
            <Link href="/bots" className="no-underline hover:text-stamp">Bots</Link>
            <a href="https://github.com/joezzy-web3/Setae" className="no-underline hover:text-stamp">Code</a>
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
