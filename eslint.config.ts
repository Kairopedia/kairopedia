import { xat } from '@withxat/eslint-config'

const config = xat({
	ignores: [
		'apps/**/*',
		'packages/**/*',
		'content/**/*',
	],
})

export default config
