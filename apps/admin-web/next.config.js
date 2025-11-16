/** @type {import('next').NextConfig} */
const path = require('path')

const nextConfig = {
  images: {
    domains: ['localhost'],
  },
  transpilePackages: ['@pdv/shared'],
  webpack: (config) => {
    // Facilitar dev apontando para o código-fonte do pacote compartilhado
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      ['@pdv/shared']: path.resolve(__dirname, '../../packages/shared/src/index.ts'),
      ['@pdv/shared/*']: path.resolve(__dirname, '../../packages/shared/src'),
    }
    return config
  },
  async headers() {
    return [
      {
        // Aplicar headers CORS para todas as rotas da API
        source: '/api/:path*',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: '*', // Em produção, especifique os domínios exatos
          },
          {
            key: 'Access-Control-Allow-Methods',
            value: 'GET, POST, PUT, DELETE, OPTIONS',
          },
          {
            key: 'Access-Control-Allow-Headers',
            value: 'Content-Type, Authorization, X-Requested-With',
          },
          {
            key: 'Access-Control-Max-Age',
            value: '86400', // 24 horas
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;