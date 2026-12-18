import type { GameBundle } from './validate.ts'

import { GAMES_DIR, validateGamesDir } from './validate.ts'

export { ASSETS_DIR, assetsRequired, gameIconPath, GAMES_DIR, hasAssets, validateGamesDir } from './validate.ts'
export type { GameBundle, ValidationIssue, ValidationResult } from './validate.ts'

export async function loadAllGames(gamesDir = GAMES_DIR): Promise<GameBundle[]> {
	const { bundles, issues } = await validateGamesDir(gamesDir)
	if (issues.length > 0) {
		const details = issues.map(issue => `- ${issue.file}: ${issue.message}`).join('\n')
		throw new Error(`Invalid Kairopedia game data:\n${details}`)
	}
	return bundles
}

export async function loadGame(id: string, gamesDir = GAMES_DIR): Promise<GameBundle | undefined> {
	const bundles = await loadAllGames(gamesDir)
	return bundles.find(bundle => bundle.game.id === id)
}
