import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Avoid Next.js devtools pointer-capture console noise in development.
  devIndicators: false,
};

export default nextConfig;
