import { bindings, defineConfig } from 'cf/config'

import * as entrypoint from './worker/index.ts' with { type: 'cf-worker' }

export default defineConfig({
	worker: {
		assets: {
			// The Worker answers for every path without an asset. Setting notFoundHandling or runWorkerFirst
			// would have Cloudflare answer some of them on its own.
			htmlHandling: 'drop-trailing-slash',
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
