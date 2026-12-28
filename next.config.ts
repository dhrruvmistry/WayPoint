import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  turbopack: { root: __dirname },
  outputFileTracingRoot: __dirname,
  async headers() {
    return ["/world/:file*", "/photos/:file*"].map((source) => ({ source, headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] }));
  },
};

export default nextConfig;
