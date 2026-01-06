/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverActions: true,
  },
  outputFileTracingIncludes: {
    // Ensure the bundled widget JS is packaged with serverless functions (Netlify)
    'app/widget.js/route': ['../widget/dist/widget.js'],
  },
  // Allow widget to be served from this domain
  async headers() {
    return [
      {
        source: '/widget.js',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: '*',
          },
          {
            key: 'Access-Control-Allow-Methods',
            value: 'GET, OPTIONS',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;





