import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@firdaus/shared', '@firdaus/ui'],
  poweredByHeader: false,
};

export default config;
