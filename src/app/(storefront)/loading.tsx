/** Storefront-wide skeleton for slow navigations (home, blog, pages). */
export default function StorefrontLoading() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="card grid min-h-[280px] place-items-center md:min-h-[380px]">
        <div className="w-full max-w-md space-y-3 px-8">
          <div className="mx-auto h-8 w-2/3 rounded bg-background" />
          <div className="mx-auto h-4 w-1/2 rounded bg-background" />
          <div className="mx-auto h-10 w-32 rounded bg-background" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="card overflow-hidden">
            <div className="aspect-square animate-pulse bg-background" />
            <div className="space-y-2 p-3">
              <div className="h-3.5 w-3/4 rounded bg-background" />
              <div className="h-4 w-1/2 rounded bg-background" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
