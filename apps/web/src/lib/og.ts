import type { GameBundle } from '@kairopedia/data'
import type { KairoAccent } from '@kairopedia/ui'

import { getComboTabLabel, getGameArchiveGroup, getGameIconUrl, getGameStats, getInitialRelease } from '@/lib/data'
import { pickText } from '@/lib/i18n'
import { formatNumber } from '@/lib/site'

export const OG_SIZE = { height: 630, width: 1200 }

export interface OgCard {
	accent?: KairoAccent
	iconUrl?: string
	kind: 'combos' | 'game' | 'site'
	slug: string
	subtitle?: string
	title: string
}

/** The image route and the page's alt text use the same copy, including game-specific combo labels. */
export function getOgCard(bundle?: GameBundle, kind: 'combos' | 'game' = 'game'): OgCard {
	if (!bundle) {
		return { kind: 'site', slug: 'site', title: '开罗游戏百科' }
	}

	const { game } = bundle
	const group = getGameArchiveGroup(game)
	const { catalogItemCount, comboCount } = getGameStats(bundle)
	let subtitle: string
	if (kind === 'combos') {
		subtitle = `${getComboTabLabel(bundle)} · ${formatNumber(comboCount)} 组`
	}
	else if (group === 'main' && catalogItemCount) {
		subtitle = `${formatNumber(catalogItemCount)} 条图鉴`
		if (comboCount) {
			subtitle += ` · ${formatNumber(comboCount)} 组搭配`
		}
	}
	else {
		const label = { main: '作品档案', retro: '早期作品', unlocalized: '未汉化作品' }[group]
		subtitle = `${label} · ${getInitialRelease(game).year}`
	}
	return {
		accent: game.accent,
		iconUrl: getGameIconUrl(game),
		kind,
		slug: `games/${game.id}${kind === 'combos' ? '/combos' : ''}`,
		subtitle,
		title: pickText(game.names),
	}
}
