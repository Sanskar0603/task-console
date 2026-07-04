/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: {
    dirs: ['app', 'components', 'features', 'lib', 'services', 'store'],
  },
};

export default nextConfig;
