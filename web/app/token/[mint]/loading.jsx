export default function Loading() {
  return (
    <div className="pt-16">
      <p className="label">Launch read</p>
      <h1 className="mt-3">Reading the first 30 minutes…</h1>
      <div className="sheet tape mt-10 max-w-2xl p-6 text-quiet">
        <p>Pulling the launch&apos;s pools, its first trades and its developer wallet from CoinGecko, then scoring them with the frozen model.</p>
        <p className="mt-3 text-sm">Busy launches can take a few seconds.</p>
      </div>
    </div>
  );
}
