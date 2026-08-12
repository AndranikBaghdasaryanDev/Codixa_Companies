/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // Company logos come from arbitrary corporate domains, so no host allowlist
    // is possible; `unoptimized` keeps them working without proxying.
    unoptimized: true,
  },
};

export default nextConfig;
