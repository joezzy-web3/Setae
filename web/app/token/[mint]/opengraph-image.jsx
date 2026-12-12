// The card a shared launch link shows on X, Telegram and elsewhere: name, guard verdict, score, rug risk and the
// live $100 round-trip quote. Built from the same guard answer and quote the page and the API use.
import { ImageResponse } from "next/og";
import { guard } from "../../../lib/guard.mjs";
import { exitTest } from "../../../lib/exitquote.mjs";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Setae launch read";
export const revalidate = 300;

const C = { bg: "#d8c3a0", paper: "#f3ecdc", ink: "#1f1810", quiet: "#4f4230", red: "#c8102e", blue: "#1b4d89", amber: "#b45309" };
const VERDICT = { block: ["BLOCK", C.red], caution: ["CAUTION", C.amber], ok: ["OK", C.blue] };

export default async function Image({ params }) {
  const { mint } = await params;
  const [g, x] = await Promise.all([guard(mint).catch(() => null), exitTest(mint).catch(() => null)]);
  const name = (g?.name || `${mint.slice(0, 4)}…${mint.slice(-4)}`).slice(0, 18);
  const [vText, vColor] = VERDICT[g?.verdict] || ["NO READ", C.quiet];
  const why = (g?.reasons?.[0] || "").replace(/^Flagged: /, "").split(". ")[0].slice(0, 90);
  const stats = [
    ["Score", g?.score != null ? `${Math.round(g.score * 100)}%` : "-"],
    ["Rug risk", g?.rug_risk?.level || "-"],
    ["$100 round trip", x?.status === "ok" ? `$${x.back_usd.toFixed(2)}` : x?.status === "no_route" ? "no route" : "-"],
  ];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: C.bg, padding: 40, fontFamily: "monospace" }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", background: C.paper, border: `3px solid ${C.ink}`, boxShadow: `10px 10px 0 ${C.ink}`, padding: "40px 48px", position: "relative" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, color: C.quiet, letterSpacing: 3 }}>
            <span>SETAE · LAUNCH READ</span><span>{`${mint.slice(0, 6)}…${mint.slice(-4)}`}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 26 }}>
            <div style={{ fontSize: 84, fontWeight: 700, color: C.ink, lineHeight: 1 }}>{name}</div>
            <div style={{ display: "flex", marginLeft: 36, border: `5px solid ${vColor}`, color: vColor, fontSize: 46, fontWeight: 700, padding: "4px 18px", transform: "rotate(-6deg)" }}>{vText}</div>
          </div>
          <div style={{ fontSize: 26, color: C.quiet, marginTop: 18, display: "flex" }}>{why || "Read from its first 30 minutes on CoinGecko data."}</div>
          <div style={{ display: "flex", marginTop: "auto", borderTop: `2px dashed ${C.ink}` }}>
            {stats.map(([k, v], i) => (
              <div key={k} style={{ flex: 1, display: "flex", flexDirection: "column", paddingTop: 22, paddingLeft: i ? 28 : 0, borderLeft: i ? `2px dashed ${C.ink}` : "none" }}>
                <span style={{ fontSize: 20, color: C.quiet, letterSpacing: 2 }}>{k.toUpperCase()}</span>
                <span style={{ fontSize: 54, fontWeight: 700, color: k === "Rug risk" && v === "high" ? C.red : C.ink, marginTop: 6 }}>{v}</span>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 18, color: C.quiet, marginTop: 22 }}>
            <span>setae.vercel.app · evidence before conviction</span><span>Data: CoinGecko · alerts on Solana</span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
