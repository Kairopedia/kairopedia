import type { GameBundle } from '@kairopedia/data'
import type { Game, OtherName } from '@kairopedia/schema'

import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

import { gameIconPath, GAMES_DIR, loadAllGames } from '@kairopedia/data'

import { pickText } from '@/lib/i18n'

let gamesPromise: Promise<GameBundle[]> | undefined

/** Platform badges group editions; store links and release dates stay separate. */
export function getPlatformBadges(game: Pick<Game, 'releases'>) {
	return game.releases.some(item => item.platform === 'switch')
		? game.releases.filter(item => item.platform !== 'switch2')
		: game.releases
}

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

// How a store names an edition after the game, such as "Dream House Days DX" or "Game Dev Story+".
const EDITION_SUFFIXES: Partial<Record<string, string>> = { dx: 'DX', plus: '+', sp: 'SP' }

/** Edition names readers may search for, built from the game's own names. */
export function getEditionAliases({ editions, names }: Pick<Game, 'editions' | 'names'>): string[] {
	return editions.flatMap(({ id }) => {
		const suffix = EDITION_SUFFIXES[id]
		if (!suffix) {
			return []
		}
		const spaced = suffix === '+' ? suffix : ` ${suffix}`
		return [`${names['zh-Hans']}${suffix}`, names.ja && `${names.ja}${suffix}`, names.en && `${names.en}${spaced}`]
			.filter((alias): alias is string => Boolean(alias))
	})
}

/** Labels for the editions an entry is limited to, such as "仅 DX 版", or undefined when it is in all of them. */
export function getEditionNote(game: Pick<Game, 'editions'>, ids: string[] | undefined): string | undefined {
	if (!ids?.length) {
		return undefined
	}
	const labels = ids.map(id => game.editions.find(edition => edition.id === id)?.label ?? id).join('、')
	// Leave a space between Chinese and a Latin label, as in "仅 DX 版".
	return /^[a-z]/i.test(labels) ? `仅 ${labels}` : `仅${labels}`
}

export function getSearchAliases(entry: NamedEntry): string[] {
	const aliases = getOtherNames(entry).map(item => item.name)
	const traditional = entry.names['zh-Hant']
	return traditional ? [traditional, ...aliases] : aliases
}

export function getGameIconUrl(game: Pick<Game, 'icon' | 'id'>): string | undefined {
	// The icon files are private artwork. A checkout without them shows the fallback tile.
	const source = gameIconPath(game)
	if (!game.icon || !source || !existsSync(source)) {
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

// `kairosoft-assets` is a submodule, so Git reports a change there when its pinned commit moves.
const GAME_DATA_PATHS = ['packages/data/games', 'content/guides/basics', 'kairosoft-assets']

/**
 * Reads when game data last changed from Git history (`YYYY-MM-DD`).
 * Outside Git it returns `undefined`.
 */
export function getLatestDataUpdateDate(): string | undefined {
	try {
		const output = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...GAME_DATA_PATHS], {
			cwd: path.resolve(GAMES_DIR, '../../..'),
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'ignore'],
		}).trim()
		return output || undefined
	}
	catch {
		return undefined
	}
}
