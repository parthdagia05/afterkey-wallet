import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

initOpenNextCloudflareForDev();

const nextConfig: NextConfig = {
  // React 19 dev StrictMode double-mounts the WebGL canvas and throws "synchronously unmount a root";
  // production never double-mounts, so this only affects how `next dev` behaves.
  reactStrictMode: false,
  serverExternalPackages: ["@qorechain/sdk", "@qorechain/pqc", "@cosmjs/stargate", "@cosmjs/proto-signing"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
