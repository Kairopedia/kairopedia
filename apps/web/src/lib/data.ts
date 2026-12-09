import type { GameBundle } from '@kairopedia/data'

import { loadAllGames } from '@kairopedia/data'

let gamesPromise: Promise<GameBundle[]> | undefined

export function getAllGames(): Promise<GameBundle[]> {
	gamesPromise ??= loadAllGames()
	return gamesPromise
}
