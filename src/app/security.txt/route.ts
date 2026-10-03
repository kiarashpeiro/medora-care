/** RFC 9116 security.txt — researcher contact point. Served at
 *  /security.txt and rewritten from /.well-known/security.txt (next.config). */
export async function GET() {
  const body = [
    "Contact: mailto:karimsafari748@gmail.com",
    "Expires: 2027-10-02T00:00:00.000Z",
    "Preferred-Languages: fa, en",
    "Canonical: https://www.makesite.shop/.well-known/security.txt",
    "",
  ].join("\n");
  return new Response(body, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
