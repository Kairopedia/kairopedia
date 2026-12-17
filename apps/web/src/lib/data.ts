import type { GameBundle } from '@kairopedia/data'
import type { Game, OtherName } from '@kairopedia/schema'

import { execFileSync } from 'node:child_process'
import path from 'node:path'

import { GAMES_DIR, loadAllGames } from '@kairopedia/data'

import { pickText } from '@/lib/i18n'

let gamesPromise: Promise<GameBundle[]> | undefined

export function getAllGames(): Promise<GameBundle[]> {
	gamesPromise ??= loadAllGames()
	return gamesPromise
}

type NamedEntry = Partial<Pick<Game, 'appStore'>> & Pick<Game, 'names' | 'otherNames'>

export function getOtherNames({ appStore = [], names, otherNames }: NamedEntry): OtherName[] {
	const candidates: (OtherName | { name: undefined })[] = [
		...appStore.map(item => ({
			name: item.name,
			note: item.storefronts.includes('cn') ? '国区 App Store' : 'App Store',
		})),
		...otherNames,
	]
	const seen = new Set(Object.values(names))
	return candidates.filter((item): item is OtherName => {
		if (!item.name || seen.has(item.name)) {
			return false
		}
		seen.add(item.name)
		return true
	})
}

export function getSearchAliases(entry: NamedEntry): string[] {
	const aliases = getOtherNames(entry).map(item => item.name)
	const traditional = entry.names['zh-Hant']
	return traditional ? [traditional, ...aliases] : aliases
}

export function getGameIconUrl(game: Pick<Game, 'icon' | 'id'>): string | undefined {
	if (!game.icon) {
		return undefined
	}
	return `/game-icons/${game.id}.${game.icon.endsWith('.gif') ? 'gif' : 'webp'}`
}

export function getOfficialScreenshotUrl(gameId: string, file: string): string {
	return `/game-media/${gameId}/${file}`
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

export type GameArchiveGroup = 'main' | 'retro' | 'unlocalized'

export function isRetroGame(game: Pick<Game, 'releases'>): boolean {
	return game.releases.length > 0
		&& game.releases.every(item => item.platform === 'pc' || item.platform === 'mobile-jp')
}

export function isNonZhHansGame(game: Pick<Game, 'appStore' | 'releases'>): boolean {
	return !isRetroGame(game)
		&& game.appStore.length > 0
		&& !game.appStore.some(listing => listing.languages.includes('zh-Hans'))
}

export function isBasicInfoOnlyGame(game: Pick<Game, 'appStore' | 'releases'>): boolean {
	return isRetroGame(game) || isNonZhHansGame(game)
}

export function getGameArchiveGroup(game: Pick<Game, 'appStore' | 'releases'>): GameArchiveGroup {
	if (isRetroGame(game)) {
		return 'retro'
	}
	if (isNonZhHansGame(game)) {
		return 'unlocalized'
	}
	return 'main'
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

const GAME_DATA_PATHS = ['packages/data/games', 'content/guides/basics', 'kairosoft-assets/catalog']
// A commit that touches more games than this is a sweeping edit, such as moving
// every game's artwork, and says nothing new about any one game.
const MAX_GAMES_PER_UPDATE = 3

export interface DataUpdateLog {
	gameDates: Map<string, string>
	latestDate?: string
}

/**
 * Reads when game data last changed from Git history: the newest commit date
 * overall, and each game's newest commit that touched at most a few games,
 * newest first. A shallow clone only has its tip commit, so it yields the tip
 * date and no per-game dates; outside Git it yields nothing.
 */
export function getDataUpdateLog(gameIds: ReadonlySet<string>): DataUpdateLog {
	const gameDates = new Map<string, string>()
	let log: string
	try {
		log = execFileSync('git', ['-c', 'core.quotePath=false', 'log', '--format=%x00%cs', '--name-only', '--', ...GAME_DATA_PATHS], {
			cwd: path.resolve(GAMES_DIR, '../../..'),
			encoding: 'utf8',
			maxBuffer: 64 * 1024 * 1024,
			stdio: ['ignore', 'pipe', 'ignore'],
		})
	}
	catch {
		return { gameDates }
	}

	const commits = log.split('\0').slice(1).map((chunk) => {
		const [date = '', ...files] = chunk.split('\n')
		const ids = new Set(files.map((file) => {
			const parts = file.split('/')
			return (parts[0] === 'kairosoft-assets' ? parts[2] : parts[3])?.replace(/\.json$/, '')
		}).filter(id => id !== undefined && gameIds.has(id)))
		return { date, ids }
	})

	for (const { date, ids } of commits) {
		if (ids.size > MAX_GAMES_PER_UPDATE) {
			continue
		}
		for (const id of ids) {
			if (!gameDates.has(id)) {
				gameDates.set(id, date)
			}
		}
	}

	return { gameDates, latestDate: commits[0]?.date }
}
