import { xat } from '@withxat/eslint-config'

export default xat({
	ignores: ['dist/**/*', '.astro/**/*', '.cloudflare/**/*'],
	react: true,
	tailwindcss: true,
}, {
	files: ['astro.config.ts'],
	rules: {
		'paths/import-alias': 'off',
	},
}, {
	files: ['src/pages/DESIGN.md.ts'],
	rules: {
		'unicorn/filename-case': 'off',
	},
})
