import { gameSchema } from '@kairopedia/schema'
import { describe, expect, it } from 'vitest'

import { clothier } from '../src/maps/clothier.ts'

function slots(id: string) {
	const { blocked, marks } = clothier.find(p => p.id === id)!
	const pairs = marks!.length
	return [144 - blocked.length - 2 * pairs, pairs]
}

describe('pocket-clothier floor presets', () => {
	it('keeps the original eight choices first and shares each layer across floor types', () => {
		gameSchema.shape.layoutPresets.parse(clothier)
		const layers = ['shop-1f', 'shop-2f', 'shop-b1', 'shop-3f', 'shop-4f', 'shop-5f', 'shop-6f', 'shop-7f']
		expect(clothier.slice(0, 8).map(p => p.id)).toEqual(layers)
		expect(clothier.slice(0, 8).map(p => p.layer)).toEqual(layers)
		expect(clothier[0]!.source).toContain('map_06.map')
		expect(clothier[1]!.source).toContain('map_04_f.map')
		for (const p of clothier) {
			expect([p.w, p.h]).toEqual([12, 12])
			expect(layers).toContain(p.layer)
			expect(p.id.startsWith(p.layer!)).toBe(true)
		}
	})

	it('matches the single and double counts in floor.txt before passage construction', () => {
		const basement = clothier.filter(p => p.layer === 'shop-b1')
		expect(basement.map(p => slots(p.id))).toEqual([
			[16, 0],
			[12, 2],
			[16, 0],
			[12, 2],
			[16, 0],
			[10, 4],
			[6, 6],
			[12, 2],
			[0, 4],
			[10, 11],
			[32, 0],
			[32, 0],
		])
		for (const { blocked, marks } of clothier) {
			for (const { x, y } of marks!)
				expect(blocked.some(c => c.y === y && (c.x === x || c.x === x - 1))).toBe(false)
		}
	})

	it('reserves equipment independently of movable fixtures and only adds passageways on 2F and 4F', () => {
		for (const { blocked, id, layer } of clothier) {
			expect(blocked).toContainEqual({ label: '梯口', x: 1, y: 4 })
			expect(blocked).toContainEqual({ label: '电梯预留', x: 1, y: 5 })
			expect(blocked).toContainEqual({ label: '柜台后场', x: 7, y: 3 })
			const passage = id.endsWith('-passage')
			if (passage)
				expect(['shop-2f', 'shop-4f']).toContain(layer)
			expect(blocked.filter(c => c.label === '入口')).toHaveLength(passage || layer === 'shop-1f' ? 4 : 0)
		}
		expect(slots('shop-2f-tenant-passage')).toEqual([8, 9])
		expect(slots('shop-4f-luxury-passage')).toEqual([28, 0])
		const stage = clothier.find(p => p.id === 'shop-3f-i')!.blocked.filter(c => c.label === '活动舞台')
		expect(stage.map(c => [c.x, c.y])).toEqual([[3, 2], [4, 2], [5, 2], [6, 2], [3, 3], [4, 3], [5, 3], [6, 3]])
	})
})
