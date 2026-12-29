import type { CatalogType, LayoutFile, LayoutTile } from '@kairopedia/schema'

import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { catalogFileSchema, gameBasicsSchema, layoutFileSchema } from '@kairopedia/schema'
import { parkTemplate } from '@kairopedia/schema/grid'
import { describe, expect, it, vi } from 'vitest'

import { GAMES_DIR, layoutIssues, validateGamesDir } from '../src/validate.ts'

// Loading every game takes seconds on a slow CI runner, so the tests share one copy.
const repository = await validateGamesDir(GAMES_DIR)

describe('layoutIssues', () => {
	function check(game: string, preset: string | undefined, tiles: LayoutTile[], edits: Partial<Pick<LayoutFile, 'terrain' | 'zones'>> = {}) {
		const bundle = repository.bundles.find(bundle => bundle.game.id === game)!
		const { h, w } = preset ? bundle.game.layoutPresets!.find(map => map.id === preset)! : { h: 8, w: 8 }
		const layout = layoutFileSchema.parse({
			credit: { author: 'test', permission: 'own' },
			game,
			grid: { h, w },
			id: 'test',
			preset,
			tiles,
			title: { 'zh-Hans': '布局' },
			...edits,
		})
		return layoutIssues(layout, bundle)
	}

	function marker(type: CatalogType, id: string, x = 0, y = 0): LayoutTile {
		return { h: 1, ref: { id, type }, w: 1, x, y }
	}

	it('allows touching zones and restricts only apartments to the floors used by room combos', () => {
		const game = 'dream-house-days'
		const tiles = [{ h: 1, label: '自定义标记', w: 1, x: 0, y: 0 }]
		const room = { h: 2, id: 'a', w: 2, x: 0, y: 0 }
		const next = { ...room, id: 'b', x: 2 }
		expect(check(game, undefined, tiles, { zones: [room, { ...next, x: 1 }] })).toEqual([expect.stringContaining('overlaps zone')])
		const combos = repository.bundles.find(bundle => bundle.game.id === game)!.combos!
		const floors = new Set(combos.combos.flatMap(combo => combo.floor ? [combo.floor.id] : []))
		expect(floors.size).toBe(12)
		const zones = (id: string) => [room, { ...next, floor: { id, type: 'facility' as const } }]
		for (const id of floors)
			expect(check(game, undefined, tiles, { zones: zones(id) }), id).toEqual([])
		expect(check(game, undefined, tiles, { zones: zones('chip-17') })).toEqual([expect.stringContaining('not an apartment floor')])
		expect(check('dream-park-story', undefined, tiles, { zones: zones('facility-3') })).toEqual([])
	})

	it('checks balcony flooring against the selected room and the furniture it supports', () => {
		const zones = [{ floor: { id: 'chip-38', type: 'facility' as const }, h: 2, id: 'balcony', w: 2, x: 2, y: 2 }]
		const rack = { ...marker('facility', 'chip-142', 2, 2), h: 2, w: 2 }
		const game = 'dream-house-days'
		expect(check(game, 'room-4', [rack], { zones })).toEqual([expect.stringContaining('no space for floor')])
		expect(check(game, 'room-8', [rack])).toEqual([expect.stringContaining('incompatible terrain')])
		expect(check(game, 'room-8', [rack], { zones })).toEqual([])
		expect(check(game, 'room-8', [marker('facility', 'chip-71', 2, 2)], { zones })).toEqual([expect.stringContaining('incompatible terrain')])
	})

	it('distinguishes legacy planet ground markers from buildings on edited ground', () => {
		const ground = marker('facility', 'facility-c48', 23, 23)
		const building = marker('facility', 'facility-c116', 23, 23)
		const planet = (tile: LayoutTile, terrain?: LayoutFile['terrain']) => check('final-frontier-story', 'planet-0', [tile], { terrain })
		expect(planet(ground)).toEqual([])
		expect(planet(building, { 759: 2 })).toEqual([])
		for (const code of [2, 48])
			expect(planet(ground, { 759: code })).toEqual([expect.stringContaining('duplicates a ground edit')])
	})

	it('checks the default floor above a cave but keeps an existing stair as a source of access', () => {
		const game = 'cavern-adventurers'
		for (const code of [98, 99, 100])
			expect(check(game, 'cave-2', [], { terrain: { 12: code } })).toEqual([expect.stringContaining('adjacent floors')])
		expect(check(game, 'cave-2', [], { terrain: { 12: 6 } })).toEqual([])
		for (const id of [221, 222, 266])
			expect(check(game, 'cave-2', [marker('facility', `facility-${id}`, 20)])).toEqual([expect.stringContaining('上方')])
		expect(check(game, 'cave-2', [marker('facility', 'facility-223', 20)])).toEqual([])
		expect(check(game, 'cave-25', [marker('facility', 'facility-221', 18)], { terrain: { 5: 5 } })).toEqual([])
	})

	it('uses one cell for variable-size pieces unless the layout records a real attraction plot', () => {
		const ride = marker('facility', 'facility-3')
		const lift = marker('facility', 'facility-l0', 36, 36)
		for (const [game, preset, tile] of [['dream-park-story', undefined, ride], ['shiny-ski-resort', 'slope-0', lift]] as const) {
			expect(check(game, preset, [tile])).toEqual([])
			expect(check(game, preset, [{ ...tile, w: 2 }])).toEqual([expect.stringContaining('1×1 without a plot')])
		}
		const { h, plot, w } = parkTemplate('facility:facility-3')!
		expect(check('dream-park-story', undefined, [{ ...ride, h, plot, w }])).toEqual([])
	})

	it('checks unique products and shelf temperatures across rows, not on the store floor', () => {
		const game = 'convenience-stories'
		const cold = marker('product', 'product-1')
		const frozen = marker('product', 'product-p59')
		const mixed = [cold, marker('product', 'product-3', 0, 1)]
		expect(check(game, 'shelf-xl', [cold, { ...cold, y: 1 }])).toEqual([expect.stringContaining('duplicates a product')])
		expect(check(game, 'shelf-xl', mixed)).toContainEqual(expect.stringContaining('温度'))
		expect(check(game, 'shelf-xl', [cold, marker('product', 'product-4', 0, 1)])).toEqual([])
		expect(check(game, undefined, mixed)).toEqual([])
		expect(check(game, 'freezer-s', [cold])).toEqual([expect.stringContaining('冷冻柜')])
		expect(check(game, 'freezer-s', [frozen])).toEqual([])
		expect(check(game, 'shelf-m', [frozen])).toEqual([expect.stringContaining('冷冻商品')])
		const shelf = { h: 1, label: '自定义货柜', w: 1, x: 0, y: 0 }
		expect(check(game, 'store-1-0', [shelf])).toEqual([])
		expect(check(game, 'store-1-0', [{ ...cold, ...shelf }])).toEqual([expect.stringContaining('product as a store shelf')])
	})

	it('checks the second facing of a turned port against the correct coastline', () => {
		const port = { ...marker('facility', 'facility-f19'), h: 3, w: 3 }
		const north = { ...port, x: 44, y: 53 }
		const west = { ...port, x: 53, y: 48 }
		const island = (tile: LayoutTile) => check('tropical-resort-story', 'south-0', [tile])
		expect(island({ ...north, turned: true })).toEqual([])
		expect(island(north)).toEqual([expect.stringContaining('港口')])
		expect(island(west)).toEqual([])
		expect(island({ ...west, turned: true })).toEqual([expect.stringContaining('港口')])
	})

	it('only auto-faces machines when the direction was omitted', () => {
		const machine = marker('equipment', 'equipment-26')
		const next = { ...machine, x: 1 }
		const arcade = (tiles: LayoutTile[]) => check('pocket-arcade-story', 'arcade-0', tiles)
		expect(arcade([machine, next])).toEqual([])
		expect(arcade([{ ...machine, direction: 0 }, next])).toContainEqual(expect.stringContaining('机台正面'))
		expect(arcade([next, { ...machine, turned: true }])).toContainEqual(expect.stringContaining('已有机台'))
	})

	it('checks the stair approach without requiring a second station floor', () => {
		const stair = { ...marker('facility', 'facility-c13', 6, 6), h: 2, w: 2 }
		const station = (tile: LayoutTile) => check('station-manager', 'healthy-hills-2f-3', [tile, { h: 1, label: '入口', w: 1, x: 8, y: 6 }])
		expect(station(stair)).toEqual([])
		expect(station({ ...stair, turned: true })).toEqual([expect.stringContaining('本层')])
	})
})

describe('validateGamesDir', () => {
	it('validates the repository dataset with zero issues', async () => {
		const result = repository
		expect(result.issues).toEqual([])
		expect(result.bundles.length).toBeGreaterThan(0)
		for (const { game } of result.bundles.filter(({ game }) => game.layoutLinks || game.id === 'high-sea-saga')) {
			expect(game.layoutPresets?.length, game.id).toBeGreaterThan(0)
		}
	})

	it('distinguishes facility footprints, variable routes and shelf slots', async () => {
		const { bundles } = repository
		const games = new Map(bundles.map(bundle => [bundle.game.id, bundle]))
		const restaurant = games.get('one-piece-grand-gourmet')!
		expect(restaurant.layouts.find(layout => layout.id === 'start')?.tiles).toHaveLength(7)
		expect(new Set(restaurant.game.layoutRules?.rotate).size).toBe(100)
		expect(new Set(restaurant.game.layoutRules?.keepLast).size).toBe(17)
		for (const map of restaurant.game.layoutPresets!) {
			expect(new Set(map.marks?.filter(cell => cell.label === '残骸').map(cell => `${cell.x},${cell.y}`)).size).toBe(49)
		}
		const pens = games.get('zoo-park-story')?.catalogs.facility?.items.filter(item => item.names['zh-Hans'] === '饲养圈4格')
		expect(pens?.map(item => item.stats?.size).sort()).toEqual(['2×2', '4×1'])
		const rides = games.get('dream-park-story')?.catalogs.facility?.items
		expect(rides?.find(item => item.id === 'facility-3')?.stats?.size).toBe('可变')
		expect(rides?.find(item => item.id === 'facility-6')?.stats?.size).toBe('3×3')
		const shelves = games.get('convenience-stories')?.game.layoutPresets
		expect(shelves?.find(preset => preset.id === 'freezer-s')).toMatchObject({ h: 1, w: 3 })
		expect(shelves?.find(preset => preset.id === 'shelf-xl')).toMatchObject({ h: 3, w: 4 })
	})

	it('requires markers to fit one cell of the selected catalog', async () => {
		const root = await mkdtemp(path.join(os.tmpdir(), 'kairopedia-markers-'))
		try {
			const dir = path.join(root, 'demo-game')
			await mkdir(path.join(dir, 'layouts'), { recursive: true })
			const names = { 'zh-Hans': '测试' }
			await writeFile(path.join(dir, 'game.json'), JSON.stringify({
				catalogTypes: ['product'],
				id: 'demo-game',
				layoutMarkerType: 'product',
				names,
			}))
			await writeFile(path.join(dir, 'product.json'), JSON.stringify({
				game: 'demo-game',
				items: [{ id: 'rice', names }],
				type: 'product',
			}))
			await writeFile(path.join(dir, 'layouts/demo.json'), JSON.stringify({
				credit: { author: 'test', permission: 'own' },
				game: 'demo-game',
				grid: { h: 4, w: 4 },
				id: 'demo',
				tiles: [1, 2].map((w, x) => ({ h: 1, ref: { id: 'rice', type: 'product' }, w, x, y: 0 })),
				title: names,
			}))
			const { issues } = await validateGamesDir(root)
			expect(issues.filter(issue => issue.file.includes('layouts/'))).toEqual([
				{ file: 'demo-game/layouts/demo.json', message: 'Tile 1 (rice) must be a 1×1 product marker' },
			])
		}
		finally {
			await rm(root, { force: true, recursive: true })
		}
	})

	it('checks the full footprint against fixed cells only on the selected preset', async () => {
		const root = await mkdtemp(path.join(os.tmpdir(), 'kairopedia-layout-'))
		try {
			const dir = path.join(root, 'demo-game')
			await mkdir(path.join(dir, 'layouts'), { recursive: true })
			const grid = { h: 5, w: 7 }
			await writeFile(path.join(dir, 'game.json'), JSON.stringify({
				id: 'demo-game',
				layoutPresets: [{ ...grid, blocked: [{ label: '柱', x: 5, y: 2 }], id: 'ship', label: '船', source: 'test' }],
				names: { 'zh-Hans': '测试' },
			}))
			for (const [id, preset] of [['custom', undefined], ['blocked', 'ship'], ['unknown', 'missing']]) {
				await writeFile(path.join(dir, 'layouts', `${id}.json`), JSON.stringify({
					credit: { author: 'test', permission: 'own' },
					game: 'demo-game',
					grid,
					id,
					preset,
					tiles: [{ h: 1, label: '厨房', w: 2, x: 4, y: 2 }],
					title: { 'zh-Hans': '布局' },
				}))
			}
			const { issues } = await validateGamesDir(root)
			expect(issues.filter(issue => issue.file.includes('layouts/'))).toEqual(expect.arrayContaining([
				{ file: 'demo-game/layouts/blocked.json', message: 'Tile 0 (厨房) overlaps a blocked cell at 5,2' },
				{ file: 'demo-game/layouts/unknown.json', message: 'Unknown or mismatched layout preset "missing"' },
			]))
			expect(issues.some(issue => issue.file.endsWith('custom.json'))).toBe(false)
		}
		finally {
			await rm(root, { force: true, recursive: true })
		}
	})

	it('only accepts up to two distinct highlights from the catalog’s own stats', () => {
		const catalog = {
			game: 'demo-game',
			items: [{ id: 'park', names: { 'zh-Hans': '公园' }, stats: { cost: 0, size: '2×1', time: 5 } }],
			type: 'facility',
		}
		expect(catalogFileSchema.parse({ ...catalog, highlights: ['size', 'cost'] }).highlights).toEqual(['size', 'cost'])
		for (const highlights of [['build'], ['cost', 'cost'], ['size', 'cost', 'time']]) {
			expect(catalogFileSchema.safeParse({ ...catalog, highlights }).success).toBe(false)
		}
	})

	it('keeps game-specific tables searchable and traceable to their sources', async () => {
		const { bundles } = repository
		for (const { catalogs, combos, game } of bundles) {
			const entries = [...Object.values(catalogs).flatMap(catalog => catalog.items), ...combos?.combos ?? []]
			for (const entry of entries) {
				const key = `${game.id}/${entry.id}`
				expect(entry.source, key).toMatch(/Switch|APK|Android|xls\/|A\d{2}|语言包|https?:\/\/wikiwiki\.jp\//i)
				expect(JSON.stringify(entry), key).not.toMatch(/https?:\/\/(?!wikiwiki\.jp\/)/i)
			}
			for (const catalog of Object.values(catalogs)) {
				const key = `${game.id}/${catalog.type}`
				if (catalog.type === 'mechanic') {
					expect(catalog.label, key).toBeTruthy()
				}
				expect(catalog.items.length, key).toBeGreaterThan(0)
				for (const stat of Object.keys(catalog.columns ?? {})) {
					expect(catalog.items.some(item => item.stats?.[stat] !== undefined), `${key}/${stat}`).toBe(true)
				}
			}
		}
	})

	it('keeps sourced quick guides linked to existing games and entries', async () => {
		const { bundles } = repository
		const dir = path.resolve(GAMES_DIR, '../../../content/guides/basics')
		const files = (await readdir(dir)).filter(file => file.endsWith('.json'))
		const games = new Map(bundles.map(bundle => [`${bundle.game.id}.json`, bundle]))
		expect(files.length).toBeGreaterThan(0)
		for (const file of files) {
			const bundle = games.get(file)
			expect.assert(bundle, file)
			const data = JSON.parse(await readFile(path.join(dir, file), 'utf8'))
			const { topics } = gameBasicsSchema.parse(data)
			expect(new Set(topics.map(topic => topic.title)).size, file).toBe(topics.length)
			// Keep editorial citations in `source`, outside the reader-facing copy.
			for (const { entries, title } of topics) {
				expect(title, file).not.toMatch(/（[^）]*(?:Android|APK|Switch|版本|暂译|原表|ID|txt|\d\.\d+\.\d)/)
				for (const { answer, question } of entries) {
					expect(`${question} ${answer}`, file).not.toMatch(/\.txt\b|\.lproj\/|(?:Android|Switch)\s*(?:版游戏数据|(?:版\s*)?v?\d)/i)
				}
				for (const link of entries.flatMap(entry => entry.links ?? [])) {
					const key = `${file}/${link.type}/${link.id}`
					expect(bundle.catalogs[link.type]?.items.some(item => item.id === link.id), key).toBe(true)
					if (link.page === 'combos') {
						const matches = bundle.combos?.combos.filter(combo => combo.items.some(item => item.type === link.type && item.id === link.id))
						expect(matches, key).toHaveLength(link.count)
					}
				}
			}
		}
	})

	it('preserves school rank requirements and game-specific units', async () => {
		const { bundles } = repository
		const school = bundles.find(bundle => bundle.game.id === 'pocket-academy-3')?.catalogs.school
		expect(Object.keys(school?.columns ?? {})).toEqual(['popular', 'level', 'score', 'spot', 'cost', 'fee'])
		expect(school?.columns?.cost).toEqual({ label: '升级费用', suffix: ' G' })
		expect(school?.items.at(-1)?.stats).toMatchObject({ cost: 3000000, score: 400, spot: 16 })
	})

	it('includes all Pocket Academy 3 spots with searchable effects and three facilities', async () => {
		const { bundles } = repository
		const spots = bundles.find(bundle => bundle.game.id === 'pocket-academy-3')?.combos?.combos ?? []
		expect(spots).toHaveLength(66)
		for (const spot of spots) {
			expect(spot.bonus?.['zh-Hans']).toBeTruthy()
			expect(new Set(spot.items.map(item => item.id)).size).toBe(3)
		}
		expect(spots.find(spot => spot.name?.['zh-Hans'] === '考试')?.items.map(item => item.id).sort())
			.toEqual(['cherry-tree', 'daffodil', 'library'])
	})

	it('distinguishes repeated plant requirements from selectable animals in zoo areas', async () => {
		const { bundles } = repository
		const { combos } = bundles.find(bundle => bundle.game.id === 'zoo-park-story')!
		const flowers = combos!.combos.find(combo => combo.name?.['zh-Hans'] === '赏花区')!
		expect(flowers.items.map(item => item.id)).toEqual(['facility-3', 'facility-f25', 'facility-f25'])
		const ranch = combos!.combos.find(combo => combo.name?.['zh-Hans'] === '牧场区')!
		expect(ranch.items).toHaveLength(4)
		expect(ranch.bonus?.['zh-Hans']).toContain('任意3个')
	})

	it('keeps skating textbook requirements separate from overlapping food affinities', async () => {
		const { bundles } = repository
		const { combos } = bundles.find(bundle => bundle.game.id === 'skating-rink-story')!
		expect(combos?.connectors).toEqual({ normal: { 'zh-Hans': '需要' } })
		const water = combos!.combos.filter(({ items }) => items[0]?.id === 'dish-f0' && items[1]?.id === 'ingredient-i100')
		expect(water.map(combo => combo.rating).sort()).toEqual(['creative', 'good'])
		const pairs = combos!.combos.map(combo => [combo.rating, ...combo.items.map(item => item.id)].join(':'))
		expect(new Set(pairs).size).toBe(pairs.length)
	})

	it('keeps visitor gift thresholds separate from sponsor unlocks and first wins', async () => {
		const { bundles } = repository
		const { combos } = bundles.find(bundle => bundle.game.id === 'pocket-stables')!
		const gifts = combos!.combos.filter(combo => combo.rating === 'creative' && combo.items[0]?.id === 'customer-c52')
		expect(gifts.map(combo => [combo.items[1]?.id, combo.bonus?.['zh-Hans']])).toEqual([
			['item-i1', expect.stringContaining('30%')],
			['item-i70', expect.stringContaining('60%')],
			['item-i85', expect.stringContaining('100%')],
		])
	})

	it('keeps arcade corner recipes distinct from the rewards that unlock them', async () => {
		const { bundles } = repository
		const { catalogs, combos } = bundles.find(bundle => bundle.game.id === 'pocket-arcade-story')!
		const machines = new Map(catalogs.equipment!.items.map(item => [item.id, item.names['zh-Hans']]))
		const recipes = new Map(catalogs.region!.items.map(item => [item.id, item.stats?.devices]))
		for (const { items: [corner, ...inputs] } of combos!.combos.filter(combo => combo.rating === 'great')) {
			expect(inputs.map(input => machines.get(input.id)).join('、')).toBe(recipes.get(corner!.id))
			recipes.delete(corner!.id)
		}
		expect(recipes.size).toBe(0)
	})

	it('keeps Fashion Mall recipes and reverse lookups consistent with the clothing catalog', async () => {
		const { bundles } = repository
		const { catalogs, combos } = bundles.find(bundle => bundle.game.id === 'fashion-mall-story')!
		expect(combos?.connectors?.normal?.['zh-Hans']).toBe('＝')
		const materials = new Map(catalogs.ingredient!.items.map(item => [item.id, item.names['zh-Hans']]))
		const recipes = new Map(catalogs.product!.items.filter(item => item.stats?.recipe).map(item => [item.id, item.stats?.recipe]))
		const uses = new Map<string, number>()
		for (const { items: [result, ...inputs] } of combos!.combos) {
			expect(recipes.get(result!.id)).toBe(inputs.map(item => materials.get(item.id)).join(' + '))
			recipes.delete(result!.id)
			for (const input of inputs) {
				uses.set(input.id, (uses.get(input.id) ?? 0) + 1)
			}
		}
		expect(recipes.size).toBe(0)
		for (const item of catalogs.ingredient!.items) {
			expect(uses.get(item.id) ?? 0, item.id).toBe(item.stats?.count)
		}
	})

	it('catches broken references, duplicate relationships and records without a source version', async () => {
		const tmpRoot = await mkdtemp(path.join(os.tmpdir(), 'kairopedia-data-test-'))
		try {
			const gameDir = path.join(tmpRoot, 'demo-game')
			await mkdir(gameDir, { recursive: true })
			await writeFile(
				path.join(gameDir, 'game.json'),
				JSON.stringify({
					catalogTypes: ['genre'],
					hasCombos: true,
					id: 'demo-game',
					layoutSkip: ['genre:rpg', 'genre:gone'],
					names: { 'zh-Hans': '测试游戏' },
					releases: [],
					tags: [],
				}),
			)
			await writeFile(
				path.join(gameDir, 'genres.json'),
				JSON.stringify({
					game: 'demo-game',
					items: [
						{ id: 'rpg', names: { 'zh-Hans': 'RPG' }, source: 'Switch 版游戏数据：xls/English.lproj/genre.txt 第 1 行', tags: [] },
						{ id: 'racing', names: { 'zh-Hans': '竞速' }, source: 'Android 2.5.9 genre.txt ID 1', sourceVersion: '2.5.9', tags: [] },
						{ id: 'puzzle', names: { 'zh-Hans': '益智' }, source: 'Android 1.6.4 genre.txt ID 2', sourceVersion: 'Android 1.6.4', tags: [] },
						{ id: 'sim', names: { 'zh-Hans': '模拟' }, source: 'https://wikiwiki.jp/kairoparknew/demo/1', tags: [] },
					],
					type: 'genre',
				}),
			)
			const items = [{ id: 'rpg', type: 'genre' }, { id: 'racing', type: 'genre' }]
			await writeFile(
				path.join(gameDir, 'combos.json'),
				JSON.stringify({
					combos: [
						{ id: 'original', items, rating: 'great' },
						{ id: 'duplicate', items, rating: 'great', source: 'another source' },
						{ id: 'reverse', items: items.toReversed(), rating: 'great' },
						{ id: 'other-role', items, rating: 'good' },
						{ id: 'extra-input', items: [...items, items[0]], rating: 'great' },
						{ bonus: { 'zh-Hans': '另一种效果' }, id: 'other-effect', items, rating: 'great' },
						{
							id: 'broken-combo',
							items: [
								{ id: 'rpg', type: 'genre' },
								{ id: 'does-not-exist', type: 'genre' },
							],
							rating: 'great',
						},
					],
					game: 'demo-game',
				}),
			)

			const result = await validateGamesDir(tmpRoot)
			const messages = result.issues.filter(issue => issue.file === 'demo-game/combos.json').map(issue => issue.message)
			expect(messages).toHaveLength(2)
			expect(messages).toContain('Combo "duplicate" duplicates "original"')
			expect(messages).toContain('Combo "broken-combo" references unknown genre id "does-not-exist"')
			expect(result.issues.filter(issue => issue.message.includes('layout rule piece')).map(issue => issue.message)).toEqual(['Unknown layout rule piece "genre:gone"'])
			// Records read from a game file need a platform and version; WikiWiki-only records do not.
			expect(result.issues.filter(issue => issue.file === 'demo-game/genres.json').map(issue => issue.message)).toEqual([
				'"rpg" cites game data but has no sourceVersion',
				'"racing" sourceVersion "2.5.9" should name the platform and version, such as "Switch v7" or "Android 1.6.4"',
			])
		}
		finally {
			await rm(tmpRoot, { force: true, recursive: true })
		}
	})

	it('catches undeclared and duplicate editions', async () => {
		const tmpRoot = await mkdtemp(path.join(os.tmpdir(), 'kairopedia-data-test-'))
		try {
			const gameDir = path.join(tmpRoot, 'demo-game')
			await mkdir(gameDir, { recursive: true })
			const listing = { inAppPurchases: false, languages: ['ja'], pricing: 'paid', releaseDate: '2024', storefronts: ['jp'] }
			await writeFile(
				path.join(gameDir, 'game.json'),
				JSON.stringify({
					appStore: [
						{ ...listing, edition: 'standard', id: '1' },
						{ ...listing, edition: 'dx', id: '2' },
						{ ...listing, edition: 'sp', id: '3' },
					],
					catalogTypes: ['genre'],
					editions: [
						{ id: 'dx', label: 'DX 版' },
						{ id: 'dx', label: 'DX 版' },
					],
					hasCombos: true,
					id: 'demo-game',
					names: { 'zh-Hans': '测试游戏' },
				}),
			)
			await writeFile(
				path.join(gameDir, 'genres.json'),
				JSON.stringify({
					game: 'demo-game',
					items: [
						{ editions: ['dx'], id: 'rpg', names: { 'zh-Hans': 'RPG' } },
						{ editions: ['plus'], id: 'racing', names: { 'zh-Hans': '竞速' } },
					],
					type: 'genre',
				}),
			)
			await writeFile(
				path.join(gameDir, 'combos.json'),
				JSON.stringify({
					combos: [
						{ editions: ['dx'], id: 'known', items: [{ id: 'rpg', type: 'genre' }, { id: 'racing', type: 'genre' }], rating: 'great' },
						{ editions: ['sp'], id: 'unknown', items: [{ id: 'racing', type: 'genre' }, { id: 'rpg', type: 'genre' }], rating: 'good' },
					],
					game: 'demo-game',
				}),
			)

			const { issues } = await validateGamesDir(tmpRoot)
			expect(issues.map(issue => `${issue.file}: ${issue.message}`)).toEqual([
				'demo-game/game.json: Duplicate edition id "dx"',
				'demo-game/game.json: App Store listing 3 is the "sp" edition, which game.editions does not declare',
				'demo-game/genres.json: "racing" lists edition "plus", which game.editions does not declare',
				'demo-game/combos.json: "unknown" lists edition "sp", which game.editions does not declare',
			])
		}
		finally {
			await rm(tmpRoot, { force: true, recursive: true })
		}
	})

	it('catches missing icon and screenshot files once the artwork is there', async () => {
		const tmpRoot = await mkdtemp(path.join(os.tmpdir(), 'kairopedia-data-test-'))
		try {
			const gamesDir = path.join(tmpRoot, 'games')
			const assetsDir = path.join(tmpRoot, 'kairosoft-assets')
			const gameDir = path.join(gamesDir, 'demo-game')
			const officialDir = path.join(assetsDir, 'official/demo-game')
			await mkdir(gameDir, { recursive: true })
			await mkdir(officialDir, { recursive: true })
			await writeFile(
				path.join(gameDir, 'game.json'),
				JSON.stringify({
					catalogTypes: [],
					hasCombos: false,
					icon: 'icon.jpg',
					id: 'demo-game',
					names: { 'zh-Hans': '测试游戏' },
					releases: [],
					tags: [],
				}),
			)
			await writeFile(
				path.join(officialDir, 'media.json'),
				JSON.stringify({
					copyright: '© Kairosoft',
					game: 'demo-game',
					screenshots: [
						{ file: '01.webp', height: 540, source: 'steam', width: 960 },
					],
				}),
			)

			const result = await validateGamesDir(gamesDir, assetsDir)
			expect(result.issues.some(issue => issue.message.includes('01.webp'))).toBe(true)
			expect(result.issues.some(issue => issue.message.includes('icons/demo-game.jpg'))).toBe(true)

			// A checkout without the private artwork still validates its data.
			vi.stubEnv('KAIROPEDIA_REQUIRE_ASSETS', '')
			const bare = await validateGamesDir(gamesDir, path.join(tmpRoot, 'no-assets'))
			expect(bare.issues).toEqual([])
			expect(bare.bundles[0]?.official).toBeNull()
		}
		finally {
			vi.unstubAllEnvs()
			await rm(tmpRoot, { force: true, recursive: true })
		}
	})
})
