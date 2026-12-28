import type { Game } from './game.ts'
import type { Preset, Rect } from './grid.ts'
import type { Piece } from './station.ts'

import { frameRotations } from './frame-rotations.ts'
import { frontierRotate } from './frontier.ts'
import { islandLevels } from './island-levels.ts'
import { modelRotations } from './model-rotations.ts'
import { resortFacings } from './resort.ts'
import { directions } from './station.ts'

// Each cycle starts at the catalog footprint. Digits are map directions; letters
// are model or frame indices without a known compass bearing. Capitals swap axes.
const cycles = new Map<string, Map<string, string>>()
for (const [game, groups] of Object.entries({ ...frameRotations, ...modelRotations })) {
	const entries = new Map<string, string>()
	for (const [cycle, keys] of Object.entries(groups)) {
		for (const key of keys) entries.set(key, cycle)
	}
	cycles.set(game, entries)
}

// chips.txt rotateFlag 15; the remaining two-way models have masks 6 or 9.
const frontierFour = new Set([21, 29, 38, 41, 62, 63, 97, 109, 116, 117, 118, 120, 121, 124, 135, 142, 144, 145, 146, 147, 160, 167, 168, 169, 174, 176, 177, 180, 182, 183, 191, 205, 210, 211, 212, 215, 216, 263, 264])

// chip.txt: type 0–3 and an empty cantReflect field, excluding unbuildable models.
const parkReflect = new Set([0, 1, 2, 3, 5, 6, 8, 9, 10, 23, 24, 25, 29, 30, 31, 33, 34, 42, 45, 53, 54, 69, 70, 71, 72, 73, 74, 75, 76, 81, 84, 100, 101, 102, 103, 104, 105, 106, 110, 111, 112, 113, 114, 115, 117, 118, 119, 120, 121, 122, 123, 125, 133, 134, 135, 136, 137, 138, 139, 140, 141, 142, 143, 144, 145, 146, 147, 148, 149, 150, 151, 152])

export function arcadeMachine(key: string) {
	return key.startsWith('equipment:equipment-') && Number(key.slice(20)) >= 26
}

// Only floor00–09 have flag 2 in mapchip_main.txt.
export const arcadeFloor = /^equipment:equipment-\d$/

export function rotationCycle(game: string, key: string, rules?: Game['layoutRules'], preset?: Preset) {
	const table = cycles.get(game)
	if (table)
		return table.get(key) ?? ''
	const id = Number(/^facility:facility-[cf]?(\d+)$/.exec(key)?.[1])
	switch (game) {
		case 'final-frontier-story':
			if (!frontierRotate(key))
				return ''
			return frontierFour.has(id) ? '0123' : [70, 133, 137, 267].includes(id) ? '21' : '03'
		case 'station-manager':
			// chip_model.txt: 0x2000 wins over 0x400000. Stair ends aren't buildable.
			if (!Number.isInteger(id) || [14, 51, 119, 125, 151, 157, 158, 159, 160, 306].includes(id))
				return ''
			return [101, 116, 123, 124, 172, 175, 176, 178, 179, 180, 181, 182, 183, 185, 186, 187, 189, 197, 198, 199].includes(id) ? '12' : '0123'
		case 'tropical-resort-story': return resortFacings(key).join('')
		case 'wild-park-manager': return parkReflect.has(id) ? 'AB' : ''
		case 'oh-edo-towns': return id >= 0 && ![43, 44, 45, 63, 80, 91, 97].includes(id) ? 'ab' : ''
		case 'venture-towns': return id >= 0 && ![41, 48, 64, 68, 86, 102].includes(id) ? 'ab' : ''
		case 'skyship-quest-story': return id > 25 ? 'ab' : ''
		case 'dream-town-island':
			if (id >= 29 && id <= 35)
				return '0123'
			// ChipModel.rotateSeb is absent on terrain and most road tiles.
			return (id >= 25 && id <= 192 && id !== 31) || [195, 199, 203].includes(id) || (id >= 234 && id <= 281 && id !== 247) ? 'ab' : ''
		case 'convenience-stories': return preset?.layer?.startsWith('store-') && key.startsWith('shelf:') ? '0123' : ''
		case 'pocket-arcade-story': return arcadeMachine(key) ? '0123' : ''
		case 'dream-park-story':
			// The game's x axis runs down the board. Right, Down, Up become ↓, →, ←.
			return id >= 1 && id <= 32 ? [9, 17, 18, 19, 27].includes(id) ? '21' : '213' : ''
		case 'high-sea-saga':
		case 'epic-astro-story':
		case 'world-cruise-story':
		case 'cavern-adventurers':
		case 'mega-mall-story-2':
		case 'the-pyraplex':
		case 'pocket-clothier': return ''
	}
	if (rules?.rotate)
		return rules.rotate.includes(key) ? 'AB' : ''
	// No verified direction table: keep the planner's original rectangle rule.
	return undefined
}

/** Undefined means the location adds no restriction. An empty list forbids placement. */
export function localDirections({ preset, tiles }: { preset?: Preset | undefined, tiles: Piece[] }, tile: Piece, ignore?: number) {
	if (!preset)
		return
	const { h, w } = preset
	const arcade = preset.layer === 'arcade' && arcadeMachine(tile.key)
	const levels = /^facility:facility-(?:29|3[0-5])$/.test(tile.key) && islandLevels[preset.id]
	if (!arcade && !levels)
		return
	const level = (x: number, y: number) => levels ? levels.find(([start, length]) => y * w + x >= start && y * w + x < start + length)?.[2] ?? 0 : 0
	const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h
	return directions.flatMap(([dx, dy], d) => {
		const x = tile.x + dx
		const y = tile.y + dy
		if (!inside(x, y))
			return []
		if (arcade) {
			const front = tiles.find((t, i) => i !== ignore && t.x === x && t.y === y)
			return !front || arcadeFloor.test(front.key) ? [d] : []
		}
		const backX = tile.x - dx
		const backY = tile.y - dy
		const here = level(tile.x, tile.y)
		return inside(backX, backY) && level(x, y) === here + 1 && [here, here - 1].includes(level(backX, backY)) ? [d] : []
	})
}

export function canRotate(game: string, key = '', rules?: Game['layoutRules'], square = false, preset?: Preset) {
	const cycle = rotationCycle(game, key, rules, preset)
	return cycle === undefined ? !square : cycle.length > 1
}

export function orientations(cycle: string | undefined, { h, w }: Pick<Rect, 'h' | 'w'>): { direction?: number, h: number, variant?: number, w: number }[] {
	if (!cycle)
		return cycle === undefined && w !== h ? [{ h, w }, { h: w, w: h }] : [{ h, w }]
	return Array.from(cycle, (code, index) => {
		const direction = Number(code)
		const variant = Number.isNaN(direction)
		const swap = variant ? code === code.toUpperCase() && index % 2 : (direction - Number(cycle[0])) % 2
		return { ...swap ? { h: w, w: h } : { h, w }, ...variant ? { variant: index } : { direction } }
	})
}
