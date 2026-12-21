import type { Preset } from '@kairopedia/schema/grid'

import { canRotate, resolveAreas, terrainAllows } from '@kairopedia/schema/grid'
import { expect, it } from 'vitest'

import { floors } from '../../../packages/data/src/maps/floors.ts'
import { regions } from '../../../packages/data/src/maps/regions.ts'
import { stages } from '../../../packages/data/src/maps/stages.ts'
import { towns } from '../../../packages/data/src/maps/towns.ts'
import { resizeRects } from '@/lib/layout-coordinates'
import { changeBoard, counts, decodePlan, encodePlan, fits } from '@/lib/layout-plan'
import { packPreset, unpackPreset } from '@/lib/layout-presets'

const tile = { h: 1, key: 'facility:chair', w: 1, x: 2, y: 2 }

function board(preset: Preset) {
	return { grid: { h: preset.h, w: preset.w }, preset, tiles: [tile], zones: [] }
}

it('restores generated maps by id, including equal-sized expansion stages', () => {
	for (const presets of Object.values({ ...floors, ...regions, ...stages, ...towns })) {
		for (const preset of presets) {
			expect(unpackPreset(packPreset(preset))).toEqual(preset)
			const plan = { ...board(preset), tiles: [{ ...tile, x: preset.w - 1, y: preset.h - 1 }] }
			const restored = decodePlan(encodePlan(plan, undefined), presets, undefined)
			expect(restored?.preset).toBe(preset)
			expect(restored?.tiles).toEqual(plan.tiles)
		}
	}
})

it('rejects water, slopes and height differences but allows a level plateau', () => {
	const preset = { ...towns['venture-towns']![0]!, heights: [0, 20, 20, 21, 20], w: 5, water: [{ x: 4, y: 0 }] }
	const allowed = (x: number, w: number) => terrainAllows(preset, [], { h: 1, w, x, y: 0 })
	expect(allowed(0, 2)).toBe(false)
	expect(allowed(1, 2)).toBe(true)
	expect(allowed(3, 1)).toBe(false)
	expect(allowed(4, 1)).toBe(false)
})

it('retains legacy footprints on rebuilt stairs and after catalog corrections', () => {
	const presets = floors['high-sea-saga']!
	const old = btoa(JSON.stringify({ g: [7, 10], p: 'upper-dx', t: [['facility:chair', 0, 0, 1, 1]], v: 1, z: [] }))
	const restored = decodePlan(old, presets, undefined)!
	expect(restored.tiles).toEqual([{ ...tile, x: 0, y: 0 }])
	expect(fits(restored, restored.tiles[0]!, 0)).toBe(false)
	const rocket = btoa(JSON.stringify({ g: [16, 12], t: [['facility:facility-116', 14, 10, 2, 2]], v: 1, z: [] }))
	expect(decodePlan(rocket, [], undefined)?.tiles).toEqual([{ h: 2, key: 'facility:facility-116', w: 2, x: 14, y: 10 }])
	expect(canRotate('venture-towns')).toBe(false)
	expect(canRotate('oh-edo-towns')).toBe(false)
})

it('keeps each deck independent when expanding and sharing', () => {
	const presets = floors['high-sea-saga']!
	const upper = presets.find(p => p.id === 'upper-dx')!
	const lower = presets.find(p => p.id === 'lower-dx')!
	const larger = presets.find(p => p.id === 'upper-dx-1')!
	const plan = changeBoard(board(upper), lower, lower, undefined)
	expect(plan.tiles).toEqual([])
	plan.tiles.push({ ...tile, x: 1 })
	const linked = decodePlan(encodePlan(plan, undefined), presets, undefined)!
	const next = changeBoard(linked, larger, larger, undefined)
	expect(next.tiles).toEqual([{ ...tile, x: 3 }])
	expect(counts(next).tiles).toBe(2)
	expect(changeBoard(next, lower, lower, undefined).tiles).toEqual(plan.tiles)
})

it('inserts ship rows at the cabin seam and clips only the removed strip', () => {
	const [start, next] = floors['world-cruise-story']!.filter(p => p.layer === 'deck-1')
	const items = [13, 14, 29].map(y => ({ ...tile, y }))
	const moved = resizeRects(items, start!, next!, undefined)
	expect(moved.map(item => item.y)).toEqual([13, 17, 32])
	expect(resizeRects([...moved, { ...tile, y: 15 }], next!, start!, undefined)).toEqual(items)
})

it('uses actual origins rather than the link anchor for asymmetric growth', () => {
	for (const [maps, x, y] of [
		[stages['pool-slide-story']!, 7, 2],
		[stages['pocket-academy-3']!, 2, 7],
		[regions['dream-park-story']!, 36, 56],
	] as const) {
		expect(resizeRects([tile], maps[0]!, maps[1]!, undefined)).toEqual([{ ...tile, x, y }])
	}
})

it('checks the entire footprint and preserves non-linear area choices in links', () => {
	const presets = regions['basketball-club-story']!
	const preset = presets[0]!
	const closed = { ...board(preset), tiles: [] }
	const across = { ...tile, w: 2, x: 7, y: 11 }
	expect(fits(closed, across)).toBe(false)
	const opened = changeBoard(closed, preset, preset, undefined, ['2', '4'])
	expect(fits(opened, across)).toBe(true)
	expect(decodePlan(encodePlan(opened, undefined), presets, undefined)?.open).toEqual(['4', '2'])
	const golf = regions['forest-golf-planner']![0]!
	expect(resolveAreas(golf, ['2', '3'])).toEqual([])
	expect(resolveAreas(golf, ['1', '2', '3'])).toEqual(['1', '3', '2'])
})
