import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  async redirects() {
    return [
      // No landing page: everyone starts on the job search. Permanent (308), so search engines give /jobs the
      // home page's standing. To bring back the home page in src/app/page.tsx, delete this.
      { source: "/", destination: "/jobs", permanent: true },
    ];
  },
};

export default nextConfig;
