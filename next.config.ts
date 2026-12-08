import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/api/og/**": ["./src/assets/fonts/**/*"],
    "/api/cron/**": ["./src/assets/fonts/**/*"],
    "/api/telegram-digest": ["./src/assets/fonts/**/*"],
  },
};

export default nextConfig;
