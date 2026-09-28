import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  compress: true,
  poweredByHeader: false,
  // Silence "ignored package-lock.json outside git repo" + slimmer tracing
  outputFileTracingRoot: path.join(__dirname),
  experimental: {
    optimizePackageImports: ["three"],
  },
};

export default nextConfig;
