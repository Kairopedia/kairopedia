import { xat } from '@withxat/eslint-config'

export default xat({
	react: true,
	tailwindcss: {
		settings: {
			entryPoint: 'src/styles/kairo-ui.css',
		},
	},
}, {
	rules: {
		'react-refresh/only-export-components': 'off',
	},
})
