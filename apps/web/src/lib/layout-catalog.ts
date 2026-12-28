import type { GameBundle } from '@kairopedia/data'
import type { CatalogItem, CatalogType, Combo } from '@kairopedia/schema'

import { isBasicInfoOnlyGame } from '@/lib/data'

/** A catalog entry that stands on the map, with the cells it takes up. */
interface PlannerItem {
	h: number
	item: CatalogItem
	/** As the planner shows it, such as `2×3`. Some pieces grow to any size, and some games list no sizes. */
	size: string
	type: CatalogType
	w: number
}

export function hasPlanner({ game, layouts }: Pick<GameBundle, 'game' | 'layouts'>) {
	return !isBasicInfoOnlyGame(game) && (layouts.length > 0 || !!game.layoutPresets)
}

/** Everything a game's planner can put on its maps, by `type:id`. Older plans may also hold a piece it skips now. */
export function getPlannerItems(bundle: GameBundle, withSkipped = false): Map<string, PlannerItem> {
	const { catalogs, game } = bundle
	if (!hasPlanner(bundle)) {
		return new Map()
	}
	const marker = game.layoutMarkerType
	// Region dimensions describe the map, not a piece that can be placed on it.
	const types = marker ? [marker] : game.catalogTypes.filter(type => ['equipment', 'facility', 'furniture'].includes(type))
	return new Map(types.flatMap(type => (catalogs[type]?.items ?? []).flatMap((item): [string, PlannerItem][] => {
		const key = `${type}:${item.id}`
		const size = item.stats?.size
		const match = !marker && typeof size === 'string' ? /^(\d+)\s*[×x]\s*(\d+)$/.exec(size.trim()) : null
		if ((!match && !marker && size !== '可变') || (!withSkipped && game.layoutSkip?.includes(key))) {
			return []
		}
		const w = Number(match?.[1] ?? 1)
		const h = Number(match?.[2] ?? 1)
		return [[key, { h, item, size: match ? `${w}×${h}` : size === '可变' ? '可变' : '标记', type, w }]]
	})))
}

/** A shelf holds one temperature. Keep its categories as alternatives, not every possible trio of products. */
function shelfRecipes(combo: Combo, themes: CatalogItem[], products: Map<string, PlannerItem>): Combo[] {
	const slots = combo.items.map(({ id }) => themes.find(theme => theme.id === id))
	const names = slots.map(theme => theme?.names['zh-Hans']?.replace(/（子?类别）$/, ''))
	const shelves = Map.groupBy(products.values(), ({ item }) => item.stats?.temperature)
	return [...shelves.values()].flatMap((shelf) => {
		const items: Combo['items'] = []
		for (const [i, theme] of slots.entries()) {
			const choices = shelf.filter(({ item }) => theme && names[i] === (theme.category === '类别' ? item.category : item.stats?.sub))
			// Repeated slots require different products, even when they ask for the same category.
			const first = choices.findIndex(({ item }) => !items.some(part => part.id === item.id))
			if (first < 0) {
				return []
			}
			const or = choices.toSpliced(first, 1).map(({ item }) => item.id)
			items.push({ id: choices[first]!.item.id, ...(or.length && { or }), type: 'product' })
		}
		return [{ ...combo, items, name: { 'zh-Hans': names.join('＋') } }]
	})
}

export function plannerKeys(items: Combo['items']) {
	if (items.some(part => part.or)) {
		const productSlots = items.map(({ id, or = [], type }) => [id, ...or].map(key => `${type}:${key}`))
		return { keys: [...new Set(productSlots.flat())], productSlots }
	}
	return { keys: items.map(part => `${part.type}:${part.id}`) }
}

/** The combos made of placeable pieces alone. */
export function getPlannerCombos(bundle: GameBundle): Combo[] {
	const items = getPlannerItems(bundle)
	return (bundle.combos?.combos ?? [])
		.filter(combo => !bundle.game.comboRange?.skip?.includes(combo.id))
		.flatMap((combo) => {
			if (bundle.game.id === 'convenience-stories' && combo.items.every(part => part.type === 'theme')) {
				return shelfRecipes(combo, bundle.catalogs.theme?.items ?? [], items)
			}
			return combo.items
				.map(({ id, or = [], type }) => [id, ...or].map(id => ({ id, type })).filter(part => items.has(`${part.type}:${part.id}`)))
				.reduce<Combo['items'][]>((lists, parts) => lists.flatMap(list => parts.map(part => [...list, part])), [[]])
				.map(items => ({ ...combo, items }))
		})
}
