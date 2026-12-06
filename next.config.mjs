// Next.js configuration for RailFood.
//   npm run dev        -> http://localhost:5173  (and http://YOUR-PC-IP:5173 on your Wi-Fi)
//   npm run dev:https  -> https://YOUR-PC-IP:5173 (needed for the in-app camera scanner on a phone)

// Older .env files used VITE_ names. They still work: each NEXT_PUBLIC_ value
// falls back to its old VITE_ name, so you do not have to edit your .env.
const env = (name) => process.env[`NEXT_PUBLIC_${name}`] || process.env[`VITE_${name}`] || '';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_SUPABASE_URL: env('SUPABASE_URL'),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: env('SUPABASE_PUBLISHABLE_KEY'),
    NEXT_PUBLIC_APP_URL: env('APP_URL'),
  },
  // Lets phones on your Wi-Fi load the dev server's scripts (npm run dev).
  allowedDevOrigins: ['127.0.0.1', '192.168.*.*', '10.*.*.*', '172.*.*.*', '*.local'],
  // The landing film frames never change under the same name, so browsers may keep them.
  async headers() {
    return [{ source: '/film/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }];
  },
};

export default nextConfig;
