import process from "process";
import createMDX from "@next/mdx";

/** @type {import("next").NextConfig} */
const nextConfig = {
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  // Keep next dev from writing its own instructions into AGENTS.md.
  agentRules: false,
  // Hide the dev tools badge so it does not cover buttons on the TV and phones.
  devIndicators: false,
  // Phones on the home network open the game by IP address. Without this, next dev blocks their
  // live-update connection and the page reloads itself every ~40 seconds.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  experimental: {
    agentUpgrade: false,
  },
};

// https://github.com/vercel/next.js/discussions/57555
if (process.env.NODE_ENV === "production") {
  nextConfig.compiler = {
    removeConsole: true,
  };
}

const withMDX = createMDX({
  extension: /\.mdx?$/,
});

// Merge MDX config with Next.js config
export default withMDX(nextConfig);
