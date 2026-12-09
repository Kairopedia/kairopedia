import { unified } from '@astrojs/markdown-remark'
import mdx from '@astrojs/mdx'
import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'
import remarkCjkFriendly from 'remark-cjk-friendly'
import remarkCjkFriendlyGfmStrikethrough from 'remark-cjk-friendly-gfm-strikethrough'

export default defineConfig({
	compressHTML: true,
	integrations: [react(), mdx(), sitemap()],
	markdown: {
		processor: unified({
			remarkPlugins: [remarkCjkFriendly, remarkCjkFriendlyGfmStrikethrough],
		}),
	},
	prefetch: {
		defaultStrategy: 'viewport',
		prefetchAll: true,
	},
	site: 'https://kairopedia.com',
	trailingSlash: 'never',
	vite: {
		plugins: [tailwindcss()],
	},
})
