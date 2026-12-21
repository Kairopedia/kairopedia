import type { GameBundle } from '@kairopedia/data'

import type { ExplorerGameItem } from '@/components/game-explorer'

import {
	getAllGames,
	getComboTabLabel,
	getEditionAliases,
	getGameIconUrl,
	getGameStats,
	getInitialRelease,
	getPlatformBadges,
	getSearchAliases,
	isBasicInfoOnlyGame,
} from '@/lib/data'
import { CATALOG_TYPE_LABELS, formatTag, isGenreTag, pickText } from '@/lib/i18n'
import { getPlayProfile } from '@/lib/play-styles'

export interface GameCategory {
	games: ExplorerGameItem[]
	label: string
	tag: string
}

function toExplorerGame(bundle: GameBundle): ExplorerGameItem {
	const stats = getGameStats(bundle)
	const release = getInitialRelease(bundle.game)
	const catalogLabels = bundle.game.catalogTypes
		.slice(0, 3)
		.map(type => bundle.catalogs[type]?.label ?? CATALOG_TYPE_LABELS[type])

	const namesSearch = [
		bundle.game.id,
		bundle.game.names['zh-Hans'],
		bundle.game.names.ja,
		bundle.game.names.en,
		...getSearchAliases(bundle.game),
		...getEditionAliases(bundle.game),
	]
		.filter(Boolean)
		.join(' ')

	return {
		accent: bundle.game.accent,
		catalogItemCount: stats.catalogItemCount,
		catalogSummary: catalogLabels.join(' · '),
		comboCount: stats.comboCount,
		comboTitle: bundle.game.hasCombos ? getComboTabLabel(bundle) : undefined,
		hasCombos: bundle.game.hasCombos,
		iconUrl: getGameIconUrl(bundle.game),
		id: bundle.game.id,
		isNew: bundle.game.tags.includes('new-release'),
		name: pickText(bundle.game.names),
		namesSearch,
		platforms: getPlatformBadges(bundle.game).map(item => item.platform),
		play: getPlayProfile(bundle.game),
		releaseMonth: release.month ?? '待补录',
		releaseYear: release.year ?? '----',
		sortKey: release.sortKey,
		tags: bundle.game.tags,
	}
}

/** Modern games with full data, newest first. */
export async function getExplorerGames(): Promise<ExplorerGameItem[]> {
	const games = await getAllGames()
	return games
		.filter(bundle => !isBasicInfoOnlyGame(bundle.game))
		.map(toExplorerGame)
		.toSorted((a, b) => b.sortKey.localeCompare(a.sortKey) || a.name.localeCompare(b.name, 'zh-Hans-CN'))
}

/** 经典代表 and 近期新作 first, then every genre from the largest down. Each keeps the order it is given. */
export function getGameCategories(games: ExplorerGameItem[]): GameCategory[] {
	const byTag = new Map<string, ExplorerGameItem[]>()
	for (const game of games) {
		for (const tag of game.tags) {
			byTag.set(tag, [...byTag.get(tag) ?? [], game])
		}
	}
	const genres = [...byTag.keys()]
		.filter(isGenreTag)
		.toSorted((a, b) => byTag.get(b)!.length - byTag.get(a)!.length)

	return ['classic', 'new-release', ...genres]
		.filter(tag => byTag.has(tag))
		.map(tag => ({ games: byTag.get(tag)!, label: formatTag(tag), tag }))
}

export function getYearRange(games: ExplorerGameItem[]): string {
	const years = games
		.map(item => item.releaseYear)
		.filter(year => /^\d{4}$/.test(year))
		.toSorted((a, b) => a.localeCompare(b))
	return years.length >= 2 ? `${years[0]}–${years.at(-1)}` : years[0] ?? ''
}
