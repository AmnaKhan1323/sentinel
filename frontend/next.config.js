/** @type {import('next').NextConfig} */
// The dashboard calls the backend origin directly via NEXT_PUBLIC_API_URL;
// this rewrite only covers relative /api/* requests, so point it at the
// same backend instead of hardcoding localhost in production.
const apiOrigin = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${apiOrigin}/api/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
