import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import type { HtmlTagDescriptor, Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { robots, seoBody, seoHead, sitemap } from './seo.ts'

// Vercel provides the production domain at build time, so nothing has to be hard-coded.
const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL
const siteUrl = domain ? `https://${domain}` : null
// The address of Constellation, the same setting the page itself uses.
const given = process.env.VITE_TERMINAL_URL
const terminal = given?.startsWith('https://') ? given.replace(/\/+$/, '') : null

const seo: Plugin = {
  name: 'seo',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace('<!--seo-head-->', () => seoHead(siteUrl, terminal)).replace('<!--seo-body-->', () => seoBody(terminal)) },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots(siteUrl) })
    if (siteUrl) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(siteUrl) })
  },
}
/** Asks for the 3D code and the fonts at once, instead of after the script that needs them. */
const preload: Plugin = {
  name: 'preload',
  transformIndexHtml: {
    order: 'post',
    handler: (_, { bundle }) => Object.keys(bundle ?? {}).flatMap((file): HtmlTagDescriptor[] =>
      /assets\/(Game|Sound)-.*\.js$/.test(file) ? [{ tag: 'link', attrs: { rel: 'modulepreload', href: `/${file}`, crossorigin: '' }, injectTo: 'head' }]
      : /barlow-condensed-latin-500-normal.*\.woff2$/.test(file) ? [{ tag: 'link', attrs: { rel: 'preload', href: `/${file}`, as: 'font', type: 'font/woff2', crossorigin: '' }, injectTo: 'head' }] : []),
  },
}
// `npm run preview` serves the production headers too, so a policy mistake shows up before deploying.
const hosting = JSON.parse(readFileSync('vercel.json', 'utf8')) as { headers: { headers: { key: string; value: string }[] }[] }
const headers = Object.fromEntries(hosting.headers[0]!.headers.map((h) => [h.key, h.value.replace('; upgrade-insecure-requests', '')]))

export default defineConfig({
  preview: { headers },
  plugins: [react(), seo, preload],
  // Fonts stay separate files: inlined data: URLs would need a looser Content-Security-Policy.
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1200 },
  test: { include: ['tests/**/*.test.ts'] },
})
