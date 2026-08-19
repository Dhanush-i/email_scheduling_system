/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      {
        source: '/api/schedule/:path*',
        destination: 'http://localhost:4000/api/schedule/:path*', // Proxy to Backend
      },
      {
        source: '/api/emails/:path*',
        destination: 'http://localhost:4000/api/emails/:path*', // Proxy to Backend
      }
    ];
  },
};

export default nextConfig;
