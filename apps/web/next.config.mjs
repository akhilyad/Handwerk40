/**
 * Next.js configuration. The browser always talks to the same origin (:3000)
 * and Next proxies /api/v1/* to the API process — so httpOnly auth cookies flow
 * without any CORS handling, in dev and behind a single ingress in prod.
 */

/** @type {import('next').NextConfig} */
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:4000';

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@handwerk40/shared'],
  eslint: { ignoreDuringBuilds: true },
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${apiTarget}/api/v1/:path*` }];
  },
  // The @handwerk40/shared package is consumed as TypeScript source (no build
  // step) and uses NodeNext-style ".js" import specifiers. tsc resolves those to
  // their ".ts" siblings, but webpack does not by default — so teach it to.
  webpack(config) {
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias ?? {}),
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    };
    return config;
  },
};

export default nextConfig;
