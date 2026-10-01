/** Shop skeleton — shown while the product grid loads. */
export default function ShopLoading() {
  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <div className="hidden space-y-3 lg:block" aria-hidden>
        <div className="card h-40 animate-pulse p-4">
          <div className="mb-3 h-4 w-24 rounded bg-background" />
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => <div key={i} className="h-3 w-full rounded bg-background" />)}
          </div>
        </div>
      </div>
      <div aria-hidden>
        <div className="mb-4 h-7 w-64 rounded bg-background" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="card overflow-hidden">
              <div className="aspect-square animate-pulse bg-background" />
              <div className="space-y-2 p-3">
                <div className="h-3.5 w-3/4 rounded bg-background" />
                <div className="h-3 w-1/3 rounded bg-background" />
                <div className="h-4 w-1/2 rounded bg-background" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
