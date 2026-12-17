import { defineConfig } from 'cf/config'

export default defineConfig({
	worker: {
		assets: {
			htmlHandling: 'drop-trailing-slash',
			notFoundHandling: '404-page',
		},
		compatibilityDate: '2026-12-10',
		domains: ['ui.kairopedia.com'],
		name: 'kairo-ui',
		observability: {
			enabled: true,
		},
		previewUrls: true,
		workersDev: false,
	},
})
