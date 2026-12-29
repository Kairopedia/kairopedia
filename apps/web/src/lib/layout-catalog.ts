import type { GameBundle } from '@kairopedia/data'
import type { CatalogItem, CatalogType, Combo } from '@kairopedia/schema'

import type { catalogIcon } from '@/lib/catalog-icon'
import type { PlannerProps } from '@/lib/layout-game'
import type { PlannerPiece } from '@/lib/layout-plan'

import { layoutKey, stationMap } from '@kairopedia/schema/grid'

import { isBasicInfoOnlyGame } from '@/lib/data'
import { hasEntryPage } from '@/lib/entry-page'
import { COMBO_RATING_LABELS, COMBO_RATING_ORDER, pickText } from '@/lib/i18n'
import { encodePlan } from '@/lib/layout-plan'
import { packPreset } from '@/lib/layout-presets'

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

// Where the heading alone doesn't tell us what placement costs. In particular, the zoo's
// 价格 is what visitors pay, unlike the three placement prices with the same heading here.
const PRICE_RULES: Partial<Record<string, { column: string, label?: string, unit?: string }>> = {
	'cafe-master-story': { column: 'price', label: '价格' },
	'cavern-adventurers': { column: 'ore', unit: '矿石' },
	'doraemon-dorayaki-shop-story': { column: 'price', label: '基础造价' },
	'dream-house-days': { column: 'price', label: '价格' },
	'fashion-mall-story': { column: 'cost', label: '基础造价' },
	'mega-mall-story-2': { column: 'build', label: '1 楼基础造价' },
	'pocket-harvest': { column: 'price', label: '价格' },
	// The pool guide quotes the rates in G; the facility column omits the unit.
	'pool-slide-story': { column: 'build', unit: 'G' },
	'station-manager': { column: 'cost' },
}

/** Only listed construction amounts, not ranges, rising prices or charges for using the piece. */
export function plannerPrices(bundle: GameBundle) {
	const { catalogs, game } = bundle
	const amounts = new Map<string, number>()
	let price: PlannerProps['price']
	if (game.layoutMarkerType)
		return { amounts, price }

	const rule = PRICE_RULES[game.id]
	for (const [key, { item, size, type }] of getPlannerItems(bundle, true)) {
		const columns = catalogs[type]?.columns
		const field = rule?.column ?? ['cost', 'price', 'build', 'buildPrice']
			.find(name => /^(?:基础)?(?:建造费|造价)/.test(columns?.[name]?.label ?? ''))
		if (!field)
			continue

		let value = String(item.stats?.[field] ?? '').trim()
		if (game.id === 'station-manager') {
			// The same cell lists the first copy, subsequent copies, build time and per-use fees.
			value = /(?:^|·)\s*费用\s+([\d,]+)\s*(?:·|$)/.exec(value)?.[1] ?? ''
		}
		else if (game.id === 'pool-slide-story' && size === '1×1') {
			value = value.replace(/^每格\s*/, '')
		}
		const [, digits, unit] = /^(\d+|\d{1,3}(?:,\d{3})+)\s*(G?)$/.exec(value) ?? []
		if (!digits)
			continue
		amounts.set(key, Number(digits.replaceAll(',', '')))
		const { label = '', suffix = '' } = columns?.[field] ?? {}
		price ??= {
			label: rule?.label ?? (label.startsWith('基础') ? '基础造价' : '造价'),
			unit: rule?.unit || suffix.trim() || /（(G|¥)）$/.exec(label)?.[1] || unit || '',
		}
	}
	return { amounts, price }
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

/** The page and the example checks feed the same recipes, pieces and share links to the planner. */
export function plannerProps(bundle: GameBundle, icon?: typeof catalogIcon): PlannerProps {
	const { game, layouts } = bundle
	const presets = game.layoutPresets ?? []
	const ratingLabels = { ...COMBO_RATING_LABELS }
	for (const rating of COMBO_RATING_ORDER) {
		const label = bundle.combos?.ratingLabels?.[rating]
		if (label)
			ratingLabels[rating] = pickText(label)
	}
	const { amounts, price } = plannerPrices(bundle)
	const pieces: PlannerPiece[] = [...getPlannerItems(bundle, true)].map(([key, { h, item, size, type, w }]) => {
		const label = pickText(item.names)
		const image = icon?.(game.id, type, item.id)
		const amount = amounts.get(key)
		const href = hasEntryPage({ description: pickText(item.description), unlock: pickText(item.unlock) })
			? `/games/${game.id}/catalog/${type}/${item.id}`
			: `/games/${game.id}/catalog?type=${type}&q=${encodeURIComponent(label)}`
		return {
			...(item.category && { category: item.category }),
			h,
			href,
			...(image && { image }),
			key,
			label,
			...(amount !== undefined && { price: amount }),
			size,
			...(game.layoutSkip?.includes(key) && { skipped: true }),
			...(type === 'product' && typeof item.stats?.temperature === 'string' && { temperature: item.stats.temperature }),
			w,
		}
	})
	const labels = new Map(pieces.map(({ key, label }) => [key, label]))
	const combos = getPlannerCombos(bundle)
		.toSorted((a, b) => COMBO_RATING_ORDER.indexOf(a.rating) - COMBO_RATING_ORDER.indexOf(b.rating))
		.map((combo) => {
			const bonus = pickText(combo.bonus)
			const recipe = plannerKeys(combo.items)
			const name = pickText(combo.name)
			return {
				...(bonus && { bonus }),
				...(combo.floor && { floorKey: `${combo.floor.type}:${combo.floor.id}` }),
				id: combo.id,
				...recipe,
				// Some games list the members instead of giving combos names.
				...(name && name !== recipe.keys.map(key => labels.get(key)).join('＋') && { name }),
				...(combo.note && { note: combo.note }),
				rating: combo.rating,
			}
		})
	if (combos.length && !game.comboRange)
		throw new Error(`${game.id} has placeable combos but no comboRange in game.json`)
	const floorKeys = [...new Set(combos.flatMap(combo => combo.floorKey ?? []))]
	const references = layouts.map(({ credit, demo, grid, obstacles, open, preset: id, sections, terrain, tiles, title, zones }) => {
		const preset = presets.find(item => item.id === id)
		const plan = encodePlan({
			grid,
			obstacles,
			open,
			preset: preset && sections ? stationMap(preset, sections) : preset,
			sections,
			terrain,
			tiles: tiles.map((tile) => {
				const key = layoutKey(tile, preset, presets)
				const { h, label, w } = tile
				if (!tile.ref && label && key.includes('label:') && !labels.has(key)) {
					pieces.push({ h, key, label, referenceOnly: true, size: `${w}×${h}`, w })
					labels.set(key, label)
				}
				return { ...tile, key }
			}),
			zones: zones.map(({ floor, id, label, ...rect }) => ({
				...rect,
				...(floor && { floorKey: `${floor.type}:${floor.id}` }),
				label: pickText(label) || id,
			})),
		}, game.layoutAnchor)
		return { author: credit.author, demo, plan, title: pickText(title) }
	})
	return {
		accent: game.accent,
		anchor: game.layoutAnchor,
		combos,
		copyright: bundle.official?.copyright ?? '© Kairosoft',
		floorKeys,
		id: game.id,
		links: game.layoutLinks ?? [],
		markerType: game.layoutMarkerType,
		name: pickText(game.names),
		note: game.layoutNote,
		pieces,
		presets: presets.map(packPreset),
		price,
		range: game.comboRange,
		ratingLabels,
		references,
		rules: game.layoutRules,
	}
}
