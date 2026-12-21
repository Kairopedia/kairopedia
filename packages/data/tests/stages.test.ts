import { gameSchema } from '@kairopedia/schema'
import { describe, expect, it } from 'vitest'

import { stages } from '../src/maps/stages.ts'

describe('staged maps', () => {
	it('keeps each expansion on the same original map and never shrinks the previous lot', () => {
		expect(Object.keys(stages)).toHaveLength(15)
		expect(Object.values(stages).flat()).toHaveLength(175)
		for (const [game, list] of Object.entries(stages)) {
			expect(gameSchema.shape.layoutPresets.parse(list)).toEqual(list)
			const layers = Map.groupBy(list, preset => preset.layer)
			expect(layers.size).toBe(game === 'forest-camp-story' ? 2 : game === 'convenience-stories' ? 7 : 1)
			for (const group of layers.values()) {
				for (const [index, preset] of group.entries()) {
					if (game !== 'pocket-academy-3')
						expect(preset.blocked).toEqual([])
					const prev = group[index - 1]
					if (!prev)
						continue
					expect(preset.w * preset.h).toBeGreaterThan(prev.w * prev.h)
					const { x, y } = preset.origin!
					expect(x).toBeLessThanOrEqual(prev.origin!.x)
					expect(y).toBeLessThanOrEqual(prev.origin!.y)
					expect(x + preset.w).toBeGreaterThanOrEqual(prev.origin!.x + prev.w)
					expect(y + preset.h).toBeGreaterThanOrEqual(prev.origin!.y + prev.h)
				}
			}
		}
	})

	it('counts free expansions once and crops to the ordinary building frame', () => {
		expect(stages['cafe-master-story']![1]).toMatchObject({ h: 7, origin: { x: 22, y: 25 }, w: 9 })
		expect(stages['cafe-master-story']!.at(-1)).toMatchObject({ h: 19, origin: { x: 10, y: 13 }, w: 21 })
		expect(stages['skating-rink-story']![1]).toMatchObject({ h: 14, origin: { x: 16, y: 13 }, w: 15 })
		expect(stages['skating-rink-story']!.at(-1)).toMatchObject({ h: 25, origin: { x: 2, y: 2 }, w: 29 })
		expect(stages['doraemon-dorayaki-shop-story']![1]).toMatchObject({ h: 12, w: 16 })
		expect(stages['doraemon-dorayaki-shop-story']![11]).toMatchObject({ h: 34, w: 34 })
		expect(stages['fashion-mall-story']).toHaveLength(11)
		expect(stages['zoo-park-story']!.at(-1)).toMatchObject({ h: 33, origin: { x: 2, y: 2 }, w: 32 })
	})

	it('retains asymmetric expansion directions', () => {
		const airport = stages['jumbo-airport-story']!
		expect(airport.flatMap(({ h }, i) => i && h > airport[i - 1]!.h ? [i] : [])).toEqual([2, 5, 9, 13, 16, 20])
		expect(airport.at(-1)).toMatchObject({ h: 31, origin: { x: 3, y: 1 }, w: 51 })
		expect(stages['demon-castle-story']!.map(p => p.origin!.x)).toEqual([23, 12, 12, 9, 5])
		expect(stages['pool-slide-story']!.every(p => p.origin!.y === 13)).toBe(true)
	})

	it('blocks only the campus hills and clips removable terrain to each stage', () => {
		for (const { blocked, marks, origin } of stages['pocket-academy-3']!) {
			expect(blocked).toHaveLength(12)
			expect(blocked[0]).toMatchObject({ x: 2, y: 19 - origin!.y })
			expect(marks).toHaveLength(12)
			expect(marks).toContainEqual({ label: '湖', x: 3, y: 29 - origin!.y })
		}
		const camp = stages['forest-camp-story']!.filter(p => p.layer === 'camp')
		expect(camp.map(p => p.marks?.length)).toEqual([36, 40, 40, 40, 40, 40, 40, 40])
		expect(camp.at(-1)).toMatchObject({ h: 38, origin: { x: 2, y: 2 }, w: 38 })
	})

	it('offers four connected floor stages per store, without shelves or level 703', () => {
		const stores = stages['convenience-stories']!
		expect(stores).toHaveLength(28)
		for (let area = 1; area <= 7; area++) {
			const group = stores.filter(p => p.layer === `store-${area}`)
			expect(group).toHaveLength(4)
			for (const { h, origin, w } of group) {
				expect(origin!.y + h).toBe(16)
				if (area === 2 || area === 5)
					expect(origin!.x + w).toBe(area === 2 ? 28 : 29)
				else expect(origin!.x).toBe(17)
			}
		}
	})
})
