/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // Avatar is a local file; no remote images are used in V1.
    remotePatterns: [],
  },
};

export default nextConfig;
