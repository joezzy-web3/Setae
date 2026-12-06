"use client";
import { useState } from "react";

// A small copy button next to a value, such as a token address.
export default function CopyText({ text, label = "Copy address" }) {
  const [done, setDone] = useState(false);
  async function onCopy() {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const t = document.createElement("textarea");
      t.value = text; t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
    }
    setDone(true); setTimeout(() => setDone(false), 1500);
  }
  return (
    <button type="button" onClick={onCopy} aria-label={label} title={label}
      className="num ml-2 inline-flex cursor-pointer items-center gap-1 border border-[var(--text)] bg-surface px-2 py-0.5 align-middle text-xs text-ink hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
      {done ? "Copied ✓" : (<><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="1" /><path d="M5 15V4a1 1 0 0 1 1-1h11" /></svg>Copy</>)}
    </button>
  );
}
