import type { NextConfig } from "next";
const backend = (process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || "https://smart-shop-backend-us.onrender.com").replace(/\/+$/, "");
const nextConfig: NextConfig = {
  experimental: process.env.NODE_ENV === "development" ? {proxyTimeout:130000,proxyClientMaxBodySize:"12mb"} : {},
  async rewrites() {
    return process.env.NODE_ENV === "development"
      ? [{source:"/api/backend/:path*",destination:`${backend}/:path*`}] : [];
  },
};
export default nextConfig;
