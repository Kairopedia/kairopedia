import { defineConfig } from 'cf/config'

export default defineConfig({
	worker: {
		assets: {
			htmlHandling: 'drop-trailing-slash',
			notFoundHandling: '404-page',
		},
		compatibilityDate: '2026-12-09',
		domains: ['kairopedia.com'],
		name: 'kairopedia',
		observability: {
			enabled: true,
		},
		previewUrls: true,
		workersDev: false,
	},
})
