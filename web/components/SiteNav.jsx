"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const LINKS = [["/read", "Read a launch"], ["/study", "Study"], ["/forward", "Forward test"], ["/watch", "Watcher"],
  ["/peg", "Peg watch"], ["/bots", "Bots"]];
const CODE = "https://github.com/joezzy-web3/Setae";

export default function SiteNav() {
  const path = usePathname() || "/";
  const strip = useRef(null);
  useEffect(() => {  // keep the current page's tab in view on a phone
    const el = strip.current, tab = el?.querySelector('[aria-current="page"]');
    if (el && tab) el.scrollLeft = tab.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2;
  }, [path]);
  const on = (href) => path === href || path.startsWith(href + "/") || (href === "/read" && path.startsWith("/token/"));
  return (
    <>
      {/* Desktop: a quiet row of words, the current page underlined */}
      <nav className="hidden flex-wrap justify-end gap-x-5 gap-y-1 text-sm text-quiet md:flex" aria-label="Main">
        {LINKS.map(([h, t]) => (
          <Link key={h} href={h} aria-current={on(h) ? "page" : undefined}
            className={`no-underline hover:text-stamp ${on(h) ? "text-ink underline decoration-stamp decoration-2 underline-offset-4" : ""}`}>{t}</Link>
        ))}
        <a href={CODE} className="no-underline hover:text-stamp">Code</a>
      </nav>
      {/* Phone: paper tabs in one swipeable row, the current page inked in */}
      <nav className="relative -mx-6 mt-4 w-[calc(100%+3rem)] md:hidden" aria-label="Main">
        <div ref={strip} className="flex snap-x scroll-px-6 gap-2 overflow-x-auto px-6 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {LINKS.map(([h, t]) => (
            <Link key={h} href={h} aria-current={on(h) ? "page" : undefined}
              style={on(h) ? { color: "var(--surface)" } : undefined}
              className={`shrink-0 snap-start whitespace-nowrap border px-3 py-2 text-sm no-underline shadow-[2px_2px_0_var(--border)] ${on(h) ? "border-ink bg-ink" : "border-line bg-surface active:bg-surface-2"}`}>{t}</Link>
          ))}
          <a href={CODE} className="shrink-0 snap-start whitespace-nowrap border border-line bg-surface px-3 py-2 text-sm text-ink no-underline shadow-[2px_2px_0_var(--border)]">Code ↗</a>
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-paper to-transparent" />
      </nav>
    </>
  );
}
