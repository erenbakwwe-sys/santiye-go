import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  async redirects() { return [{ source: '/favicon.ico', destination: '/icon-192.png', permanent: true }]; },
  images: {
    // AVIF, WebP'den daha küçük; desteklemeyen tarayıcıya WebP/özgün biçim gider.
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 2678400, // 31 gün: ilan fotoğrafının adresi değişince görsel de değişir
    remotePatterns: [
      // Yalnızca kendi depolamamız ve örnek görseller; "**" herkesin sunucuyu görsel işleyici olarak kullanmasına izin veriyordu.
      { protocol: "https", hostname: "*.supabase.co" },
      { protocol: "https", hostname: "images.unsplash.com" },
      {
        protocol: "http",
        hostname: "localhost",
      },
    ],
  },
};

export default nextConfig;
