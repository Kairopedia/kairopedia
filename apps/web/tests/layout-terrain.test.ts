import type { Board, PlannerPlan } from '@/lib/layout-plan'

import { expect, it } from 'vitest'

import { floors } from '../../../packages/data/src/maps/floors.ts'
import { changeBoard, decodePlan, encodePlan, fits } from '@/lib/layout-plan'
import { terrainChange } from '@/lib/layout-terrain'

const maps = floors['cavern-adventurers']!
const cell = { h: 1, w: 1, x: 12, y: 0 }

function level(depth: number, terrain: Board['terrain']): Board {
	const preset = maps[depth - 1]!
	return { grid: { h: preset.h, w: preset.w }, preset, terrain, tiles: [], zones: [] }
}

it('restores the flooded middle cell in either order after sharing a bottom-up chain of openings', () => {
	const edit = (plan: PlannerPlan, depth: number, tool: 'cave:复原' | 'cave:挑空') => {
		const preset = maps[depth - 1]!
		const next = terrainChange(changeBoard(plan, preset, preset, undefined, undefined, maps), tool, cell, maps)
		if (typeof next === 'string')
			throw new TypeError(next)
		return next
	}
	const middle = { ...level(3, { 12: 1 }), layers: [level(2, { 12: 6 }), level(4, { 12: 6 })] }
	const opened = edit(edit(middle, 3, 'cave:挑空'), 2, 'cave:挑空')
	const link = encodePlan(opened, undefined)
	for (const [first, last] of [[2, 3], [3, 2]] as const) {
		const restored = edit(edit(decodePlan(link, maps, undefined)!, first, 'cave:复原'), last, 'cave:复原')
		const floors = [restored, ...restored.layers!]
		expect(floors.find(b => b.preset === maps[2])?.terrain).toEqual({ 12: 1 })
		expect(floors.find(b => b.preset === maps[3])?.terrain).toEqual({ 12: 6 })
		expect(floors.some(b => b.underOpening)).toBe(false)
	}
})

it('protects a stair two floors below when an opening replaces its access point', () => {
	const top = level(2, { 12: 6 })
	const middle = level(3, { 12: 5, 13: 6, 14: 2, 15: 5 })
	const stair = { ...cell, key: 'facility:facility-221', x: 13 }
	const bottom = { ...level(4, { 13: 6 }), tiles: [stair] }
	expect(fits({ ...bottom, layers: [top, middle] }, stair, 0, maps)).toBe(true)
	expect(terrainChange({ ...middle, layers: [top, bottom] }, 'cave:干地', cell, maps)).toContain('下层设施')
	expect(terrainChange({ ...top, layers: [middle, bottom] }, 'cave:挑空', cell, maps)).toContain('下层设施')
})

it('protects a stair two floors below when restoring an access point isolates its room', () => {
	const top = level(2, { 12: 98 })
	const middle = { ...level(3, { 12: 99, 14: 2, 15: 6 }), underOpening: { 12: 5 } }
	const stair = { ...cell, key: 'facility:facility-221', x: 15 }
	const bottom = { ...level(4, { 15: 6 }), tiles: [stair] }
	expect(fits({ ...bottom, layers: [top, middle] }, stair, 0, maps)).toBe(true)
	expect(terrainChange({ ...top, layers: [middle, bottom] }, 'cave:复原', cell, maps)).toContain('下层设施')
})

it('allows an opening into an unsaved floor without rejecting an existing stair conflict', () => {
	const top = level(2, { 15: 6 })
	const stair = { ...cell, key: 'facility:facility-221', x: 13 }
	const bottom = { ...level(4, { 13: 6 }), tiles: [stair] }
	expect(fits(bottom, stair, 0, maps)).toBe(false)
	expect(terrainChange({ ...top, layers: [bottom] }, 'cave:挑空', { ...cell, x: 15 }, maps))
		.toMatchObject({ layers: [bottom, { terrain: { 15: 99 } }], terrain: { 15: 98 } })
})
