import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Internal TS packages ship raw .tsx — transpile them here (no build step).
  transpilePackages: ["@openvapi/ui", "@openvapi/sdk", "@openvapi/auth"],
};

export default nextConfig;
