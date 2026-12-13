/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      allowedOrigins: [
        'dailypredictorug.afrozex.com',
        '*.afrozex.com',
        'daily-predictor.matchaa9091.workers.dev'
      ]
    }
  }
};

export default nextConfig;
