import { readMedia } from "@/lib/storage";

/** Serves uploaded media from the local storage driver. Names are validated
 *  (flat, hashed, known extension) so no path traversal is possible. */
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const file = await readMedia(name);
  if (!file) return new Response("Not Found", { status: 404 });
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "content-type": file.mime,
      "cache-control": "public, max-age=31536000, immutable",
      "content-length": String(file.bytes.byteLength),
      "x-content-type-options": "nosniff",
    },
  });
}
