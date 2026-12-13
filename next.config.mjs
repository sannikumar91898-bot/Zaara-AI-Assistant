/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Phase 19: smaller/faster responses, no framework banner.
  compress: true,
  poweredByHeader: false,
  images: {
    // Avatar is a local file; no remote images are used in V1.
    remotePatterns: [],
  },
  // Home is the chat — a real HTTP redirect so every client (browser,
  // curl, no-JS) lands on /chat. app/page.tsx also redirects, as a
  // second layer, in case this config is ever bypassed.
  // Phase 14 security headers (own-site defensive hardening).
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=()" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
      ],
    }];
  },
  async redirects() {
    return [{ source: "/", destination: "/chat", permanent: false }];
  },
};

export default nextConfig;
