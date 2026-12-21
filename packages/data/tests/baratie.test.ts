import { describe, expect, it } from 'vitest'

import facility from '../games/one-piece-grand-gourmet/facility.json'
import game from '../games/one-piece-grand-gourmet/game.json'
import { restaurantDebris, restaurantRules } from '../src/maps/baratie.ts'

describe('baratie', () => {
	it('classifies all restaurant facilities and prioritizes locked floors over deck-only changes', () => {
		const changes = restaurantRules!.floorChange!
		const catalog = new Set(facility.items.map(item => `facility:${item.id}`))
		expect(catalog.size).toBe(217)
		expect(Object.keys(changes).every(key => catalog.has(key))).toBe(true)
		expect([...catalog].filter(key => !changes[key])).toHaveLength(37)
		const rules = Object.values(changes)
		expect(rules.filter(rule => rule.locked && !rule.deckOnly)).toHaveLength(50)
		expect(rules.filter(rule => !rule.locked && rule.deckOnly)).toHaveLength(114)
		expect(rules.filter(rule => !rule.locked && !rule.deckOnly)).toHaveLength(16)
		for (const id of [1120, 1121]) {
			expect(changes[`facility:chip-${id}`]).toEqual({ deckOnly: false, id: 73, locked: true })
		}
		expect(changes['facility:chip-1023']).toEqual({ deckOnly: true, id: 1, locked: false })
		expect(changes['facility:chip-6017']).toEqual({ deckOnly: false, id: 73, locked: false })
		expect(changes['facility:chip-1098']).toBeUndefined()
	})

	it('preserves indoor floors under debris through every expansion', () => {
		for (const { h, w } of game.layoutPresets) {
			const { marks, obstacle } = restaurantDebris({ h, w })
			const indoor = new Set(marks.filter(cell => cell.label === '室内地板').map(({ x, y }) => `${x + 77 - w},${y + 71 - h}`))
			expect(indoor.size).toBe(251)
			expect(indoor.has('58,54')).toBe(false)
			expect(indoor.has('59,54')).toBe(true)
			expect(indoor.has('74,67')).toBe(true)
			expect(indoor.has('74,68')).toBe(false)
			const debris = marks.filter(cell => cell.label === obstacle.label)
			expect(debris.filter(({ x, y }) => indoor.has(`${x + 77 - w},${y + 71 - h}`))).toHaveLength(34)
		}
	})
})
