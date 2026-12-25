import withPWA from 'next-pwa'
import { createRequire } from 'module'

const require = createRequire(import.meta.url)
const defaultCache = require('next-pwa/cache')

const pwaConfig = withPWA({
  dest: 'public',
  publicExcludes: ['!models/**/*'],
  clientsClaim: true,
  // Auto-injection targets the Pages Router and does not reliably fire in

  register: false,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
  // /scan?crop=paddy, /scan?crop=tomato etc. must all resolve to the same

  ignoreURLParametersMatching: [/^crop$/],
  runtimeCaching: [
    { urlPattern: ({url}) => url.origin === 'https://api.open-meteo.com', handler: 'NetworkOnly' },
    { urlPattern: ({url}) => url.pathname.startsWith('/api/'), handler: 'NetworkOnly' },
    // AI model files (model.json + .bin weight shards) — must be cached

    {
      urlPattern: ({ url }) =>
        url.pathname.startsWith('/models/') &&
        (url.pathname.endsWith('.json') || url.pathname.endsWith('.bin')),
      handler: 'CacheFirst',
      options: {
        cacheName: 'govi-nena-ai-models-v2',
        expiration: {
          maxEntries: 30,
          maxAgeSeconds: 60 * 60 * 24 * 365, 
        },
        cacheableResponse: { statuses: [0, 200] },
      },
    },
  
    ...defaultCache,
  ],
})


const nextConfig = {
  outputFileTracingRoot:process.cwd(),
  poweredByHeader:false,
  async headers() {
    return [{source:'/:path*',headers:[
      {key:'X-Content-Type-Options',value:'nosniff'},
      {key:'Referrer-Policy',value:'no-referrer'},
      {key:'X-Frame-Options',value:'DENY'},
      {key:'Permissions-Policy',value:'camera=(self), geolocation=(self), microphone=()'},
      {key:'Content-Security-Policy',value:"base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; connect-src 'self' blob: https://api.open-meteo.com; img-src 'self' data: blob:"}
    ]}];
  },
  experimental: {
  cpus: 2,
},
  turbopack: {}
}

export default pwaConfig(nextConfig)
