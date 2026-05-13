import type {NextConfig} from 'next';
import path from 'path';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  /** 避免 monorepo / 上级目录其它 lockfile 干扰 output tracing */
  outputFileTracingRoot: path.join(process.cwd()),
  async redirects() {
    return [
      {source: '/developers', destination: '/dev-center', permanent: false},
      {source: '/developers/:handle', destination: '/dev-center/:handle', permanent: false},
    ];
  },
  images: {
    remotePatterns: [
      {protocol: 'https', hostname: 'picsum.photos', pathname: '/**'},
      {protocol: 'https', hostname: 'i.pravatar.cc', pathname: '/**'},
    ],
  },
};

export default nextConfig;
