import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  transpilePackages: ['three'],
  async redirects() {
    return [{ source: '/race', destination: '/', permanent: false }]
  },
}

export default nextConfig
