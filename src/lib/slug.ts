/** Next may hand dynamic segments still percent-encoded for non-ASCII slugs
 *  (e.g. /product/آتل arrives as %D8%A2...). Decode conditionally so already
 *  decoded slugs (and slugs legitimately containing %) pass through safely. */
export async function decodedSlugParam(params: Promise<{ slug: string }>): Promise<string> {
  const raw = (await params).slug;
  return /%[0-9a-f]{2}/i.test(raw) ? decodeURIComponent(raw) : raw;
}
