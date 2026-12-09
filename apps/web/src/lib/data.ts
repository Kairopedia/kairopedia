import type { GameBundle } from '@kairopedia/data'
import type { Game } from '@kairopedia/schema'

import path from 'node:path'

import { loadAllGames } from '@kairopedia/data'

let gamesPromise: Promise<GameBundle[]> | undefined

export function getAllGames(): Promise<GameBundle[]> {
	gamesPromise ??= loadAllGames()
	return gamesPromise
}

export function getGameIconUrl(game: Pick<Game, 'icon' | 'id'>): string | undefined {
	if (!game.icon) {
		return undefined
	}
	const ext = path.extname(game.icon)
	return `/game-icons/${game.id}${ext}`
}
