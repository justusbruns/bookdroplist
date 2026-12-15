/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: __dirname,
  // /rangeur.mjs serves the command line tool from cli/
  outputFileTracingIncludes: { '/rangeur.mjs': ['./cli/rangeur.mjs'] },
  serverExternalPackages: ['@google/generative-ai'],
  // Old URLs keep working
  async redirects() {
    return [
      { source: '/list/:slug/edit', destination: '/l/:slug/bewerk', permanent: true },
      { source: '/list/:slug', destination: '/l/:slug', permanent: true },
      { source: '/dashboard', destination: '/', permanent: true },
      // The old address leads to rangeur.com. Not the API: a redirect drops the
      // Authorization header, so command line tools downloaded earlier keep working there
      {
        source: '/:path((?!api/).*)',
        has: [{ type: 'host', value: 'bookdroplist.vercel.app' }],
        destination: 'https://www.rangeur.com/:path',
        permanent: false,
      },
    ]
  },
}

module.exports = nextConfig
