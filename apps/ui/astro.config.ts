import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'

export default defineConfig({
	compressHTML: true,
	integrations: [react(), sitemap()],
	site: 'https://ui.kairopedia.com',
	trailingSlash: 'never',
	vite: {
		plugins: [tailwindcss()],
	},
})
