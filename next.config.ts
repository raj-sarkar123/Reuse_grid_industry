import type { NextConfig } from "next";
const host = process.env.NEXT_PUBLIC_SUPABASE_URL?.match(
  /^https:\/\/([a-z0-9-]+\.supabase\.co)\/?$/i,
)?.[1];
const config: NextConfig = {
  images: {
    remotePatterns: host
      ? [
          {
            protocol: "https",
            hostname: host,
            port: "",
            pathname: "/storage/v1/object/public/material-images/listings/**",
            search: "",
          },
        ]
      : [],
  },
  devIndicators: false,
  poweredByHeader: false,
  logging: { incomingRequests: false },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), payment=()",
          },
        ],
      },
    ];
  },
};
export default config;
