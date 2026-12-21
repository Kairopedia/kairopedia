import { describe, expect, it } from 'vitest'

import astro from '../games/epic-astro-story/facilities.json'
import edo from '../games/oh-edo-towns/facility.json'
import venture from '../games/venture-towns/facility.json'
import { towns } from '../src/maps/towns.ts'

describe('town starting terrain', () => {
	it('keeps the original axes, selection order and editable terrain', () => {
		const maps = [...towns['oh-edo-towns']!, ...towns['venture-towns']!]
		expect(new Set(maps.map(map => map.layer)).size).toBe(8)
		expect(maps.map(({ blocked, h, heights, label, marks, origin, w }) => {
			expect(blocked).toEqual([])
			expect(origin).toEqual({ x: 2, y: 2 })
			expect(heights).toHaveLength(w * h)
			return [label, w, h, heights?.filter(Boolean).length, marks?.filter(cell => cell.label.includes('水域')).length]
		})).toEqual([
			['平凡之国', 26, 24, 129, 18],
			['山谷之国', 26, 24, 187, 32],
			['海川之国', 26, 24, 96, 110],
			['明朗城', 26, 22, 92, 52],
			['运河城', 24, 26, 203, 67],
			['火山城', 26, 26, 451, 34],
			['密林村', 26, 24, 297, 80],
			['摩托城', 22, 26, 56, 15],
		])
	})

	it('retains raw row-major heights under roads and water', () => {
		const caldera = towns['venture-towns']![2]!
		expect(caldera.heights?.[2 * caldera.w + 7]).toBe(21)
		expect(caldera.marks).toContainEqual({ label: '道路·坡地', x: 7, y: 2 })
		expect(caldera.heights?.[2 * caldera.w + 2]).toBe(60)
		expect(caldera.marks).toContainEqual({ label: '水域·高地3层', x: 2, y: 2 })
	})
})

it('uses registered footprints in file orientation', () => {
	expect(astro.items.every(item => item.stats.size === '1×1')).toBe(true)
	for (const [catalog, wide, tall] of [
		[edo, [45, 97], [43, 44, 63, 80, 91]],
		[venture, [41, 48], [64, 68, 86, 102]],
	] as const) {
		const ids = (size: string) => catalog.items.filter(item => item.stats.size === size)
			.map(item => Number(item.id.slice('facility-'.length)))
			.sort((a, b) => a - b)
		expect(ids('2×1')).toEqual(wide)
		expect(ids('1×2')).toEqual(tall)
	}
	expect(venture.items.find(item => item.id === 'facility-116')?.stats.size).toBe('1×1')
})
