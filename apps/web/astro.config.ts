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
	integrations: [react(), mdx(), sitemap({
		customSitemaps: ['https://kairopedia.com/sitemap-entries.xml'],
		filter: page => !page.includes('/games/entry-shell'),
	})],
	markdown: {
		processor: unified({
			remarkPlugins: [remarkCjkFriendly, remarkCjkFriendlyGfmStrikethrough],
		}),
	},
	prefetch: {
		defaultStrategy: 'hover',
		prefetchAll: true,
	},
	site: 'https://kairopedia.com',
	trailingSlash: 'never',
	vite: {
		environments: {
			client: {
				build: {
					rolldownOptions: {
						output: {
							// Avoid a separate request for every small shared UI primitive.
							codeSplitting: { groups: [{ minShareCount: 2, name: 'shared-ui', test: /[/\\](?:@base-ui|packages[/\\]ui)[/\\]/ }] },
						},
					},
				},
			},
		},
		plugins: [tailwindcss()],
	},
})
