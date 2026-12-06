"use client";
import { useState } from "react";

// A code block with a copy button. `copy` is the text that goes to the clipboard (defaults to the block itself).
export default function CopyCode({ children, copy }) {
  const [done, setDone] = useState(false);
  const text = copy ?? String(children);
  async function onCopy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const t = document.createElement("textarea");
      t.value = text; t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  }
  return (
    <div className="relative mt-3">
      <pre className="num overflow-x-auto whitespace-pre bg-surface-2 p-4 pt-12 md:pt-4 md:pr-24 text-xs leading-relaxed">{children}</pre>
      <button type="button" onClick={onCopy} aria-label="Copy to clipboard"
        className="num absolute right-2 top-2 cursor-pointer border border-ink bg-surface px-2.5 py-1 text-xs text-ink shadow-[2px_2px_0_var(--text)] transition hover:-translate-y-px active:translate-y-0 active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
        {done ? "Copied ✓" : "Copy"}
      </button>
    </div>
  );
}
