"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";

const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export default function MintSearch({ label = "Read a launch", compact = false }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();
  const go = (e) => {
    e.preventDefault();
    const mint = value.trim();
    if (!MINT.test(mint)) { setError("That does not look like a Solana token address."); return; }
    setError(""); router.push(`/token/${mint}`);
  };
  return (
    <form onSubmit={go} className="flex flex-col gap-2">
      <label htmlFor="mint" className="label">{label}</label>
      <div className="sheet flex focus-within:outline focus-within:outline-2 focus-within:outline-stamp">
        <input id="mint" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Paste a Solana token address"
          className={`num min-w-0 flex-1 bg-transparent px-4 text-sm outline-none placeholder:text-quiet ${compact ? "py-2" : "py-3"}`} autoComplete="off" spellCheck="false" />
        <button type="submit" className="flex items-center gap-2 bg-stamp font-display uppercase tracking-wider px-5 text-sm text-stamp-ink transition-opacity hover:opacity-90 disabled:opacity-50" disabled={!value.trim()}>
          Read <ArrowRight size={16} strokeWidth={1.75} />
        </button>
      </div>
      <p className={`text-sm text-[var(--danger)] ${compact ? "" : "min-h-5"}`} role="alert">{error}</p>
    </form>
  );
}
