import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // All pages are dynamic (auth-gated), no static prerendering needed
  output: 'standalone',
}

export default nextConfig
