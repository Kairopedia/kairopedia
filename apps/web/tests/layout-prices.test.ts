import { loadAllGames } from '@kairopedia/data'
import { expect, it } from 'vitest'

import { plannerPrices } from '@/lib/layout-catalog'

const games = await loadAllGames()
const bundle = (id: string) => games.find(({ game }) => game.id === id)!

it.each([
	['basketball-club-story', 'facility:facility-f11', 1000, 'G'],
	['epic-astro-story', 'facility:facility-1', 200, 'G'],
	['tropical-resort-story', 'facility:facility-f43', 30000, ''],
	['pocket-academy-3', 'facility:wood-hall', 1000, 'G'],
	['forest-golf-planner', 'furniture:furniture-t107', 500, 'G'],
	['pocket-arcade-story', 'equipment:equipment-26', 20000, 'G'],
	['the-sushi-spinnery', 'facility:facility-1', 30000, '日元'],
	['oh-edo-towns', 'facility:facility-26', 3000, '两'],
	['venture-towns', 'facility:facility-30', 200, '万日元'],
	['world-cruise-story', 'facility:ship-2', 40000, ''],
	['cavern-adventurers', 'facility:facility-315', 150, '矿石'],
] as const)('uses the construction cost in %s, not upkeep, time, shop or visitor prices', (id, key, cost, unit) => {
	const { amounts, price } = plannerPrices(bundle(id))
	expect(price).toEqual({ label: '造价', unit })
	expect(amounts.get(key)).toBe(cost)
})

it('keeps single-tile rates separate from purchase prices and whole-piece construction costs', () => {
	const { amounts, price } = plannerPrices(bundle('pool-slide-story'))
	expect(price).toEqual({ label: '造价', unit: 'G' })
	expect(amounts.get('facility:facility-f18')).toBe(100)
	expect(amounts.get('facility:facility-f52')).toBe(500)
	expect(amounts.get('facility:facility-f84')).toBe(7200)
})

it('keeps explicitly free pieces and the few fixed prices among rising costs', () => {
	expect(plannerPrices(bundle('pocket-academy-3')).amounts.get('facility:ground')).toBe(0)
	const { amounts, price } = plannerPrices(bundle('dream-town-island'))
	expect(price).toEqual({ label: '造价', unit: 'G' })
	expect(amounts.get('facility:facility-8')).toBe(4)
	expect(amounts.has('facility:facility-25')).toBe(false)
	expect(amounts.has('facility:facility-1')).toBe(false)
})

it('reads only the standalone station fee, not the first copy, increment, time or usage fee', () => {
	const station = structuredClone(bundle('station-manager'))
	const { amounts } = plannerPrices(station)
	expect(amounts.get('facility:facility-c13')).toBe(100)
	expect(amounts.get('facility:facility-c51')).toBe(5000)
	expect(amounts.get('facility:facility-c109')).toBe(300)
	const gate = station.catalogs.facility!.items.find(item => item.id === 'facility-c109')!
	gate.stats!.cost = '建造时间 10 · 每次使用费用 1'
	expect(plannerPrices(station).amounts.has('facility:facility-c109')).toBe(false)
})

it.each([
	['doraemon-dorayaki-shop-story', 'facility:facility-c54', 5000, '基础造价', 'G'],
	['jumbo-airport-story', 'facility:facility-c28', 10000, '基础造价', ''],
	['hot-springs-story-2', 'facility:stage', 180000, '基础造价', '日元'],
	['fashion-mall-story', 'facility:facility-f7', 5000, '基础造价', '¥'],
	['fashion-mall-story', 'facility:facility-f38', 0, '基础造价', '¥'],
	['mega-mall-story-2', 'facility:facility-12', 400, '1 楼基础造价', 'G'],
] as const)('labels the listed base cost of %s/%s without guessing surcharges', (id, key, cost, label, unit) => {
	const { amounts, price } = plannerPrices(bundle(id))
	expect(price).toEqual({ label, unit })
	expect(amounts.get(key)).toBe(cost)
})

it('does not use an additional fee alone or price entries outside the planner', () => {
	expect(plannerPrices(bundle('doraemon-dorayaki-shop-story')).amounts.has('facility:facility-c61')).toBe(false)
	expect(plannerPrices(bundle('hot-springs-story-2')).amounts.has('facility:natural-spring')).toBe(false)
})

it('distinguishes placement prices from stall charges, admission and product creativity points', () => {
	const { amounts, price } = plannerPrices(bundle('pocket-harvest'))
	expect(price).toEqual({ label: '价格', unit: '' })
	expect(amounts.get('facility:facility-f96')).toBe(20000)
	for (const id of ['zoo-park-story', 'wild-park-manager', 'convenience-stories']) {
		expect(plannerPrices(bundle(id)), id).toEqual({ amounts: new Map(), price: undefined })
	}
})
