/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // Avatar is a local file; no remote images are used in V1.
    remotePatterns: [],
  },
  // Home is the chat — a real HTTP redirect so every client (browser,
  // curl, no-JS) lands on /chat. app/page.tsx also redirects, as a
  // second layer, in case this config is ever bypassed.
  async redirects() {
    return [{ source: "/", destination: "/chat", permanent: false }];
  },
};

export default nextConfig;
