import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Produces a small, self-contained server build for Docker / self-hosting
  // (see GOLIVE.md). Ignored by Vercel, so it's safe to leave on.
  output: "standalone",
};

export default nextConfig;
