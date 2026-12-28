export default defineNuxtConfig({
  ssr: false,
  devtools: { enabled: true },
  experimental: {
    appManifest: false
  },
  modules: [
    '@pinia/nuxt',
    '@nuxtjs/tailwindcss',
    '@vercel/analytics',
    '@vercel/speed-insights'
  ],
  runtimeConfig: {
    visionApiKey: '',
    visionApiUrl: 'https://generativelanguage.googleapis.com/v1beta/models',
    visionModel: ''
  },
  typescript: {
    strict: true,
    typeCheck: false
  },
  compatibilityDate: '2024-11-01'
})
