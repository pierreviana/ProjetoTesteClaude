import type { NextConfig } from "next";

// Extra hostnames allowed to load dev-only assets (HMR, dev chunks) when the
// dev server is opened by IP from another device on the network. Machine
// specific, so it comes from .env (DEV_ALLOWED_ORIGINS="192.168.0.10,...").
// Dev only: `next start` serves any host without this list.
const allowedDevOrigins = (process.env.DEV_ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  allowedDevOrigins,
  cacheComponents: true,
  experimental: {
    serverActions: {
      // Product form uploads images (default limit: 1 MB). Same ceiling as
      // Vercel Functions' request body (4.5 MB), so local dev behaves like
      // production; new images per save are capped at 4 MB in total.
      bodySizeLimit: "4.5mb",
    },
  },
  partialPrefetching: true,
  // PDFKit loads its font metric files from disk at runtime; bundling breaks
  // those paths, so it is required natively by Node instead.
  serverExternalPackages: ["pdfkit"],
  // ...and those .afm files are read with fs at runtime, which output file
  // tracing may miss: ship them explicitly with the report routes (Vercel).
  outputFileTracingIncludes: {
    "/api/relatorios/*": ["./node_modules/pdfkit/js/data/**/*"],
  },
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
