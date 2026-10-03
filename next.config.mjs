/** @type {import('next').NextConfig} */

const nextConfig = {
  reactStrictMode: true,
  // OneDrive sync corrupts .next artifacts (EINVAL readlink). If building inside
  // a synced folder, create `.next` as a junction to a non-synced dir, e.g.:
  //   mklink /J .next %TEMP%\medora-next   (see README §Troubleshooting)
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  serverExternalPackages: ["@prisma/client", "node-cron", "nodemailer"],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  eslint: { ignoreDuringBuilds: true },
  // Type safety is enforced via `npm run typecheck` (tsc --noEmit). The in-build
  // type pass is disabled because distDir may live outside the project (OneDrive
  // workaround) which breaks Next generated-type module resolution.
  typescript: { ignoreBuildErrors: true },
  async headers() {
    return [
      {
        // CSP is delivered per-request by src/middleware.ts (nonce-based).
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
      // Security policy contact point (also reachable via /.well-known/ rewrite).
      { source: "/security.txt", headers: [{ key: "Content-Type", value: "text/plain; charset=utf-8" }] },
    ];
  },
  async rewrites() {
    return [
      { source: "/.well-known/security.txt", destination: "/security.txt" },
    ];
  },
};

export default nextConfig;
