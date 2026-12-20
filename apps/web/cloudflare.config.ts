import { bindings, defineConfig } from 'cf/config'

import * as entrypoint from './worker/index.ts' with { type: 'cf-worker' }

export default defineConfig({
	worker: {
		assets: {
			htmlHandling: 'drop-trailing-slash',
			notFoundHandling: '404-page',
			// Browsers navigating to a path without an asset would get the 404 page without the Worker,
			// so the Worker serves entry pages first.
			runWorkerFirst: ['/games/*/catalog/*'],
		},
		compatibilityDate: '2026-12-09',
		domains: ['kairopedia.com'],
		entrypoint,
		env: {
			ASSETS: bindings.assets(),
		},
		name: 'kairopedia',
		observability: {
			enabled: true,
		},
		previewUrls: true,
		workersDev: false,
	},
})
