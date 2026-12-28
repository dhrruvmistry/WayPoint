import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  turbopack: { root: __dirname },
  outputFileTracingRoot: __dirname,
  async headers() {
    return [{ source: "/world/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] }];
  },
};

export default nextConfig;
