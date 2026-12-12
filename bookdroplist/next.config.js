/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'covers.openlibrary.org',
      },
      {
        protocol: 'https',
        hostname: 'books.google.com',
      },
      {
        protocol: 'https',
        hostname: 'books.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'i.gr-assets.com',
      },
      {
        protocol: 'https',
        hostname: 'bookcover.longitood.com',
      },
      {
        protocol: 'https',
        hostname: 'images-na.ssl-images-amazon.com',
      }
    ],
  },
  outputFileTracingRoot: __dirname,
  // Old URLs keep working
  async redirects() {
    return [
      { source: '/list/:slug/edit', destination: '/l/:slug/bewerk', permanent: true },
      { source: '/list/:slug', destination: '/l/:slug', permanent: true },
      { source: '/dashboard', destination: '/mijn', permanent: true },
    ]
  },
  serverExternalPackages: ['@google/generative-ai'],
}

module.exports = nextConfig