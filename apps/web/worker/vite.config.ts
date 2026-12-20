import { fileURLToPath } from 'node:url'

import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'

// Bundles the edge Worker in index.ts with the static site that `astro build` wrote to dist as its assets.
export default defineConfig({
	plugins: [cloudflare()],
	publicDir: 'dist',
	root: fileURLToPath(new URL('..', import.meta.url)),
})
