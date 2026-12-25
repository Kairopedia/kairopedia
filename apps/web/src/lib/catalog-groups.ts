import type { GameBundle } from '@kairopedia/data'

import type { CatalogGroupView } from '@/components/catalog-table'

import { comboParticipants } from '@kairopedia/schema'

import { catalogIcon } from '@/lib/catalog-icon'
import { labelVariants } from '@/lib/catalog-variants'
import { getAllGames, getEditionNote, getGameStats, getOtherNames, isBasicInfoOnlyGame } from '@/lib/data'
import { CATALOG_CATEGORY_LABELS, CATALOG_STAT_META, CATALOG_STAT_ORDER, CATALOG_TYPE_LABELS, COMBO_RATING_LABELS, pickText } from '@/lib/i18n'
import { getPlannerItems } from '@/lib/layout-catalog'
import { formatNumber } from '@/lib/site'
import { entrySourceSites } from '@/lib/source-sites'

export async function getCatalogGames() {
	return (await getAllGames()).filter(bundle => !isBasicInfoOnlyGame(bundle.game) && getGameStats(bundle).catalogItemCount > 0)
}

export function getCatalogGroups(bundle: GameBundle): CatalogGroupView[] {
	const { catalogs, combos, game } = bundle
	const placeable = getPlannerItems(bundle)
	// Some games use the rating field for a category rather than a quality tier.
	const greatLabel = pickText(combos?.ratingLabels?.great) || COMBO_RATING_LABELS.great
	const showGreat = ['杰作', '◎ 杰作', '相性极佳', '最佳搭配', '材料◎', '契合度完美'].includes(greatLabel)

	// How many combos each entry takes part in, and how many of those are top rated.
	const comboCounts = new Map<string, { great: number, total: number }>()
	for (const combo of combos?.combos ?? []) {
		const keys = new Set(comboParticipants(combo).map(item => `${item.type}:${item.id}`))
		for (const key of keys) {
			const counts = comboCounts.get(key) ?? { great: 0, total: 0 }
			counts.total += 1
			counts.great += combo.rating === 'great' ? 1 : 0
			comboCounts.set(key, counts)
		}
	}

	// Tabs follow the order the game declares its catalogs in, not the order their files load in.
	const groups: CatalogGroupView[] = game.catalogTypes.flatMap((type) => {
		const catalog = catalogs[type]
		if (!catalog) {
			return []
		}
		const usedStats = new Set(catalog.items.flatMap(item => Object.keys(item.stats ?? {})))
		// A game can give a shared stat its own label, unit and position.
		const order = new Set([
			...Object.keys(catalog.columns ?? {}),
			...(CATALOG_STAT_ORDER[type] ?? []),
			...Object.keys(CATALOG_STAT_META),
			...usedStats,
		])
		return {
			categoryLabel: CATALOG_CATEGORY_LABELS[type] ?? '分类',
			comboPath: `/games/${game.id}/combos?element=${encodeURIComponent(`${type}:`)}`,
			highlights: catalog.highlights,
			pagePath: `/games/${game.id}/catalog/${type}/`,
			plannerPath: `/games/${game.id}/layouts#piece=${type}:`,
			rows: catalog.items.map((item) => {
				const counts = comboCounts.get(`${type}:${item.id}`)
				const name = pickText(item.names)
				const otherNames = getOtherNames(item)
				const altNames = [...new Set([item.names.ja, item.names.en])].filter(alt => alt && alt !== name).join(' · ')
				const image = catalogIcon(game.id, type, item.id)
				const scene = type === 'facility' && catalogIcon(game.id, 'grounded', item.id)
				const editions = getEditionNote(game, item.editions)
				// Astro serializes even undefined props for every row in every tab.
				return {
					...(altNames && { altNames }),
					...(item.category && { category: item.category }),
					...(counts && { total: counts.total }),
					...(showGreat && counts?.great && { great: `${greatLabel} ${formatNumber(counts.great)}` }),
					...(item.description && { description: pickText(item.description) }),
					...(editions && { editions }),
					...(item.editorComment && { editorComment: {
						sticker: item.editorComment.sticker,
						text: item.editorComment.text,
					} }),
					id: item.id,
					...(image && { image }),
					...(scene && { scene }),
					name,
					...(item.note && { note: item.note }),
					...(otherNames.length && { otherNames }),
					...(placeable.has(`${type}:${item.id}`) && { placeable: true }),
					...(item.names['zh-Hant'] && { traditionalName: item.names['zh-Hant'] }),
					stats: Object.fromEntries(
						Object.entries(item.stats ?? {}).map(([statKey, value]) => [
							statKey,
							typeof value === 'boolean' ? (value ? '✓' : '×') : value,
						]),
					),
					...(item.unlock && { unlock: pickText(item.unlock) }),
				}
			}),
			sources: entrySourceSites(catalog.items),
			stats: [...order].filter(key => usedStats.has(key)).map((key) => {
				const column = catalog.columns?.[key] ?? CATALOG_STAT_META[key]
				// Failing the build keeps a field name from reaching the page as a heading.
				if (!column) {
					throw new Error(`No column label for stat "${key}" in ${game.id}/${type}`)
				}
				return { key, label: column.label, suffix: column.suffix }
			}),
			type,
			typeLabel: catalog.label ?? CATALOG_TYPE_LABELS[type],
		}
	})
	groups.forEach(labelVariants)
	return groups
}
