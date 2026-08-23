import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  basePath: "/skillsearch",
  assetPrefix: "/skillsearch/",
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
};

export default nextConfig;
