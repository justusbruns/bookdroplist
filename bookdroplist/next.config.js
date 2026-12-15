/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: __dirname,
  serverExternalPackages: ['@google/generative-ai'],
  // Old URLs keep working
  async redirects() {
    return [
      { source: '/list/:slug/edit', destination: '/l/:slug/bewerk', permanent: true },
      { source: '/list/:slug', destination: '/l/:slug', permanent: true },
      { source: '/dashboard', destination: '/', permanent: true },
      // The command line tool before the rename
      { source: '/leesplank.mjs', destination: '/rangeur.mjs', permanent: true },
    ]
  },
}

module.exports = nextConfig
