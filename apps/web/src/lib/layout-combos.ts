import type { ComboRange, ComboRating } from '@kairopedia/schema'
import type { Rect } from '@kairopedia/schema/grid'

import type { Board } from '@/lib/layout-plan'

/** A combo whose members can all be placed. */
export interface PlannerCombo {
	bonus?: string
	/** The floor its zone must have, such as tatami. */
	floorKey?: string
	keys: string[]
	name: string
	rating: ComboRating
}

export interface FoundCombo {
	combo: PlannerCombo
	/** Indexes into the board's tiles. */
	members: number[]
}

function contains(zone: Rect, tile: Rect) {
	return tile.x >= zone.x && tile.y >= zone.y && tile.x + tile.w <= zone.x + zone.w && tile.y + tile.h <= zone.y + zone.h
}

/** Buildings stand on the floor, so a taller one lines up by its bottom row. */
function inRow(a: Rect, b: Rect, gaps = false) {
	return a.y + a.h === b.y + b.h && (gaps || a.x + a.w === b.x || b.x + b.w === a.x)
}

function shareEdge(a: Rect, b: Rect) {
	const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
	const y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
	return (x === 0 && y > 0) || (y === 0 && x > 0)
}

/** Whether one square reaches every piece. Touching part of a large piece is enough. */
function inSquare(side: number, rects: Rect[]) {
	const span = (start: (rect: Rect) => number, size: (rect: Rect) => number) =>
		Math.max(...rects.map(start)) - Math.min(...rects.map(rect => start(rect) + size(rect) - 1)) < side
	return span(rect => rect.x, rect => rect.w) && span(rect => rect.y, rect => rect.h)
}

/** Lists the combos the board completes. A piece counts once per combo, but may belong to several combos. */
export function findCombos({ tiles, zones }: Pick<Board, 'tiles' | 'zones'>, combos: PlannerCombo[], range: ComboRange): FoundCombo[] {
	const byKey = Map.groupBy(tiles.keys(), index => tiles[index]!.key)

	const joins = (combo: PlannerCombo, members: number[], index: number) => {
		const tile = tiles[index]!
		const rects = members.map(member => tiles[member]!)
		switch (range.kind) {
			case 'row': return rects.some(rect => inRow(rect, tile, range.gaps))
			case 'square': return inSquare(range.side, [...rects, tile])
			case 'touch': return rects.some(rect => shareEdge(rect, tile))
			case 'zone': return zones.some(zone => (!combo.floorKey || zone.floorKey === combo.floorKey) && [...rects, tile].every(rect => contains(zone, rect)))
		}
	}

	return combos.flatMap((combo) => {
		const used = new Set<number>()
		// Every remaining key is tried at each step, because a chain's next link can be any of them.
		const grow = (members: number[], rest: string[]): number[] | undefined => {
			if (rest.length === 0) {
				return members
			}
			for (const key of new Set(rest)) {
				for (const index of byKey.get(key) ?? []) {
					if (used.has(index) || members.includes(index) || !joins(combo, members, index)) {
						continue
					}
					const found = grow([...members, index], rest.toSpliced(rest.indexOf(key), 1))
					if (found) {
						return found
					}
				}
			}
			return undefined
		}
		return (byKey.get(combo.keys[0]!) ?? []).flatMap((index) => {
			const members = used.has(index) ? undefined : grow([index], combo.keys.slice(1))
			members?.forEach(member => used.add(member))
			return members ? [{ combo, members }] : []
		})
	})
}
