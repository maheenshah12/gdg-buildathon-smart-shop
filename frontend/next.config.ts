import type { NextConfig } from "next";
const backend = (process.env.NEXT_PUBLIC_API_BASE_URL || "https://smart-shop-backend-658293569276.asia-south1.run.app").replace(/\/+$/, "");
const nextConfig: NextConfig = {
  experimental: process.env.NODE_ENV === "development" ? {proxyTimeout:130000,proxyClientMaxBodySize:"12mb"} : {},
  async rewrites() {
    return process.env.NODE_ENV === "development"
      ? [{source:"/api/backend/:path*",destination:`${backend}/:path*`}] : [];
  },
};
export default nextConfig;
