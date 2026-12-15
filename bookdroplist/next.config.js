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
    ]
  },
}

module.exports = nextConfig
