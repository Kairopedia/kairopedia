import process from 'node:process'

import { GAMES_DIR, validateGamesDir } from '../src/validate.ts'

async function main(): Promise<void> {
	const { bundles, issues } = await validateGamesDir(GAMES_DIR)

	if (issues.length > 0) {
		console.error(`Found ${issues.length} data validation error(s):`)
		for (const issue of issues) {
			console.error(`  - ${issue.file}: ${issue.message}`)
		}
		process.exit(1)
	}

	const totalCombos = bundles.reduce((sum, bundle) => sum + (bundle.combos?.combos.length ?? 0), 0)
	const totalItems = bundles.reduce(
		(sum, bundle) => sum + Object.values(bundle.catalogs).reduce((acc, catalog) => acc + catalog.items.length, 0),
		0,
	)

	console.log(
		`Validated ${bundles.length} game(s), ${totalItems} catalog item(s), and ${totalCombos} combo(s) cleanly.`,
	)
}

void main()
