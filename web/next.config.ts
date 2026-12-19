import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The default bottom-left indicator covers Sign out in the collapsed sidebar.
  devIndicators: false,
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
