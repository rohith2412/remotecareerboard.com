import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  async redirects() {
    return [
      // No landing page for now: everyone starts on the job search. Temporary (307), so the home page in
      // src/app/page.tsx can come back by deleting this.
      { source: "/", destination: "/jobs", permanent: false },
    ];
  },
};

export default nextConfig;
