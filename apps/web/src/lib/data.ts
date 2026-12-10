import type { GameBundle } from '@kairopedia/data'
import type { Game } from '@kairopedia/schema'

import path from 'node:path'

import { loadAllGames } from '@kairopedia/data'

import { pickText } from '@/lib/i18n'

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

export function getComboTabLabel(bundle: Pick<GameBundle, 'combos'>): string {
	return pickText(bundle.combos?.title) || '相性辞典'
}

export function getGuideSlug(entry: { data: { game: string }, id: string }): string {
	const prefix = `${entry.data.game}/`
	return entry.id.startsWith(prefix) ? entry.id.slice(prefix.length) : entry.id
}

export function getGuideHref(entry: { data: { game: string }, id: string }): string {
	return `/games/${entry.data.game}/guides/${getGuideSlug(entry)}`
}

export interface InitialReleaseInfo {
	date?: string
	month?: string
	sortKey: string
	year?: string
}

export function getInitialRelease(game: Pick<Game, 'releases' | 'tags'>): InitialReleaseInfo {
	const dated = game.releases
		.map(release => release.date)
		.filter((date): date is string => Boolean(date))
		.toSorted((a, b) => a.localeCompare(b))

	const earliest = dated[0]
	if (!earliest) {
		if (game.tags.includes('new-release')) {
			return {
				month: '发售待定',
				sortKey: '9999-99-99',
				year: '即将发售',
			}
		}
		return {
			month: '待补录',
			sortKey: '0000-00-00',
			year: '待补录',
		}
	}

	const year = earliest.slice(0, 4)
	const month = earliest.length >= 7 ? earliest.slice(0, 7) : year
	const sortKey = earliest.length === 4
		? `${earliest}-01-01`
		: earliest.length === 7
			? `${earliest}-01`
			: earliest

	return {
		date: earliest,
		month,
		sortKey,
		year,
	}
}

export function getGameStats(bundle: GameBundle): {
	catalogItemCount: number
	comboCount: number
	greatComboCount: number
} {
	const catalogItemCount = Object.values(bundle.catalogs).reduce(
		(sum, catalog) => sum + catalog.items.length,
		0,
	)
	const combos = bundle.combos?.combos ?? []
	const comboCount = combos.length
	const greatComboCount = combos.filter(combo => combo.rating === 'great').length

	return {
		catalogItemCount,
		comboCount,
		greatComboCount,
	}
}
