import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import tailwindcss from '@tailwindcss/postcss';
import autoprefixer from 'autoprefixer';

export default defineConfig({
    css: {
        postcss: {
            plugins: [
                tailwindcss,
                autoprefixer,
            ],
        },
    },
    plugins: [
        react(),
        VitePWA({
            registerType: 'autoUpdate',
            devOptions: {
                enabled: true
            },
            includeAssets: ['**/*'],
            manifest: {
                name: 'Sakina - Quran Audio App',
                short_name: 'Sakina',
                description: 'A modern, elegant PWA for listening to the Noble Quran',
                start_url: '/',
                display: 'standalone',
                orientation: 'portrait',
                background_color: '#FFFFFF',
                theme_color: '#FFFFFF',
                lang: 'ar',
                dir: 'rtl',
                icons: [
                    {
                        src: 'pwa-192x192.png',
                        sizes: '192x192',
                        type: 'image/png',
                        purpose: 'any'
                    },
                    {
                        src: 'pwa-512x512.png',
                        sizes: '512x512',
                        type: 'image/png',
                        purpose: 'any'
                    },
                    {
                        src: 'maskable-512x512.png',
                        sizes: '512x512',
                        type: 'image/png',
                        purpose: 'maskable'
                    }
                ],
                categories: ['education', 'lifestyle', 'books', 'audio']
            },
            workbox: {
                disableDevLogs: true,
                globPatterns: ['**/*.{js,css,html,ico,png,svg,json,woff2}'],
                globIgnores: [
                    '**/assets/moon-3d-*.js',
                    '**/assets/moon-color-2k-*.jpg',
                ],
                navigateFallbackDenylist: [/^\/oauth2-proxy/, /^\/api-proxy/, /^\/api/],
                runtimeCaching: [
                    {
                        urlPattern: /^https:\/\/api\.aladhan\.com\/v1\/timingsBy(?:Address|City)(?:\?.*)?$/i,
                        handler: 'NetworkOnly',
                    },
                    {
                        urlPattern: /^https:\/\/photon\.komoot\.io\/api\/(?:\?.*)?$/i,
                        handler: 'NetworkOnly',
                    },
                    {
                        urlPattern: /\/assets\/moon-3d-[\w-]+\.js$/i,
                        handler: 'CacheFirst',
                        options: {
                            cacheName: 'moon-3d-code-cache',
                            expiration: { maxEntries: 1, maxAgeSeconds: 60 * 60 * 24 * 365 },
                            cacheableResponse: { statuses: [200] },
                        },
                    },
                    {
                        urlPattern: /\/assets\/moon-color-2k-[\w-]+\.jpg$/i,
                        handler: 'CacheFirst',
                        options: {
                            cacheName: 'moon-textures-cache',
                            expiration: { maxEntries: 1, maxAgeSeconds: 60 * 60 * 24 * 365 },
                            cacheableResponse: { statuses: [200] },
                        },
                    },
                    {
                        urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                        handler: 'CacheFirst',
                        options: {
                            cacheName: 'google-fonts-cache',
                            expiration: {
                                maxEntries: 10,
                                maxAgeSeconds: 60 * 60 * 24 * 365
                            },
                            cacheableResponse: {
                                statuses: [0, 200]
                            }
                        }
                    },
                    {
                        urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
                        handler: 'CacheFirst',
                        options: {
                            cacheName: 'gstatic-fonts-cache',
                            expiration: {
                                maxEntries: 10,
                                maxAgeSeconds: 60 * 60 * 24 * 365
                            },
                            cacheableResponse: {
                                statuses: [0, 200]
                            }
                        }
                    },
                    {
                        urlPattern: /^\/(oauth2-proxy|api-proxy)/,
                        handler: 'NetworkOnly'
                    },
                    {
                        urlPattern: /^\/api\/.*/i,
                        handler: 'NetworkFirst',
                        options: {
                            cacheName: 'api-data-cache',
                            expiration: {
                                maxEntries: 50,
                                maxAgeSeconds: 60 * 60 * 24 // 24 hours
                            },
                            cacheableResponse: {
                                statuses: [0, 200]
                            }
                        }
                    },
                    {
                        urlPattern: /^https:\/\/api\.alquran\.cloud\/.*/i,
                        handler: 'NetworkFirst',
                        options: {
                            cacheName: 'alquran-api-cache',
                            expiration: {
                                maxEntries: 100,
                                maxAgeSeconds: 60 * 60 * 24 // 24 hours
                            }
                        }
                    },
                    {
                        urlPattern: /^https:\/\/(?:(?:[^/]+\.)?mp3quran\.net|cdn\.islamic\.network|download\.quranicaudio\.com)\/.*/i,
                        handler: 'CacheFirst',
                        options: {
                            cacheName: 'audio-cache',
                            expiration: {
                                maxEntries: 20,
                                maxAgeSeconds: 60 * 60 * 24 * 7 // 1 week
                            },
                            cacheableResponse: {
                                statuses: [200]
                            },
                            rangeRequests: true
                        }
                    },
                    {
                        urlPattern: /^https:\/\/static-cdn\.tarteel\.ai\/qul\/fonts\/quran_fonts\/v2\/woff2\/.*/i,
                        handler: 'CacheFirst',
                        options: {
                            cacheName: 'quran-fonts-v2-cache',
                            expiration: {
                                maxEntries: 604,
                                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
                            },
                            cacheableResponse: {
                                statuses: [0, 200]
                            }
                        }
                    }
                ]
            }
        })
    ],
    build: {
        outDir: 'dist',
        sourcemap: false,
        rollupOptions: {
            output: {
                manualChunks: {
                    'vendor': ['react', 'react-dom', 'lucide-react'],
                    'moon-3d': ['@toppk/lalune', 'three', 'astronomy-engine'],
                }
            }
        }
    },
    server: {
        proxy: {
            '/api': {
                target: 'http://localhost:3001',
                changeOrigin: true,
                secure: false,
            }
        }
    },
    test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: './src/setupTests.js',
    }
});
