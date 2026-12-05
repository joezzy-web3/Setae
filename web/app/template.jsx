// Re-runs on every page change: the stepped block reveal (Optikka-style), then the page.
export default function Template({ children }) {
  return (
    <>
      <div className="reveal" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 5) * 45 + (i > 4 ? 60 : 0)}ms` }} />)}
      </div>
      {children}
    </>
  );
}
