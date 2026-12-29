import type { Game } from '@kairopedia/schema'
import type { Preset, Rect } from '@kairopedia/schema/grid'
import type { CSSProperties } from 'react'

import type { Point } from '@/lib/layout-arrange'
import type { Board, PlannerPiece, PlannerPlan, Tile } from '@/lib/layout-plan'

import { covers, isResort, isStation, overlaps, plotCells, reserved, resolveAreas, stationFootprints } from '@kairopedia/schema/grid'

import { fits } from '@/lib/layout-plan'
import { readableGround } from '@/lib/layout-terrain'

export const CLEARANCE = 'border border-dashed border-kairo-amber bg-kairo-amber/25'

export function clearanceOn(plan: PlannerPlan, presets: Preset[]) {
	const { grid } = plan
	const checks = reserved(plan, presets).filter(({ h, w, x, y }) => x >= 0 && y >= 0 && x + w <= grid.w && y + h <= grid.h)
	if (!isStation(plan.preset))
		return checks
	// The station checks a larger footprint. Only a legal 2×2 stair or connected lift can fill part of it.
	const bodies = new Set(plan.tiles.flatMap((tile, i) => {
		if (tile.w !== 2 || tile.h !== 2 || !stationFootprints(tile) || !fits(plan, tile, i, presets))
			return []
		return plotCells(tile, grid.w)
	}))
	return checks.flatMap(({ label, source, ...rect }) => {
		const cells = plotCells(rect, grid.w).filter(i => !bodies.has(i))
		return patches(cells.map(i => ({ label, x: i % grid.w, y: Math.floor(i / grid.w) }))).map(box => ({ ...box, source }))
	})
}

/** Bridges and stands sit above the tracks, even when the track was drawn last. A plot's gaps are not part of it. */
export function tileAt({ tiles }: Board, { x, y }: Point): number {
	const above = tiles.findLastIndex(tile => !tile.plot && covers(tile, x, y))
	if (above >= 0)
		return above
	return tiles.findLastIndex((tile) => {
		if (!tile.plot || !covers(tile, x, y))
			return false
		const cell = (y - tile.y) * tile.w + x - tile.x
		return tile.plot.body.includes(cell) || tile.plot.gate.includes(cell)
	})
}

/** Draw from back to front. Keep covered ground in the checklist, after the items whose indices also serve the board. */
export function constructionTiles(board: Board, ground: Tile[]) {
	const visible = board.tiles.toSorted((a, b) => Number(!!b.plot) - Number(!!a.plot))
	const covered: Tile[] = []
	for (const tile of ground) {
		const layer = tileAt(board, tile) < 0 ? visible : covered
		layer.push(tile)
	}
	return { all: [...visible, ...covered], covered, visible }
}

/** Names hug the bottom of a row, clear of the arrows. Use the room's own edge if the row above isn't free. */
export function zoneLabelRow({ h, w, x, y }: Rect, zones: Rect[], top = 0): Rect {
	const above = { h: 1, w, x, y: y - 1 }
	return y > top && !zones.some(zone => overlaps(zone, above)) ? above : { h: 1, w, x, y: y + h - 1 }
}

/** Positions are counted in cells. `--cell` on an ancestor sets their size, so zooming renders nothing again. */
export function place({ h, w, x, y }: Rect): CSSProperties {
	return {
		height: `calc(var(--cell) * ${h})`,
		left: `calc(var(--cell) * ${x})`,
		top: `calc(var(--cell) * ${y})`,
		width: `calc(var(--cell) * ${w})`,
	}
}

/** Covers cells along with the lines on all four sides of them. A cell itself only has the ones on its left and top. */
export function frame(rect: Rect): CSSProperties {
	return { ...place(rect), height: `calc(var(--cell) * ${rect.h} + var(--line))`, width: `calc(var(--cell) * ${rect.w} + var(--line))` }
}

/** The rectangle between two cells, whichever way it was dragged. */
export function boxOf(a: Point, b: Point): Rect {
	return { h: Math.abs(a.y - b.y) + 1, w: Math.abs(a.x - b.x) + 1, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) }
}

export const sheetStyle: CSSProperties = {
	backgroundImage: ['right', 'bottom'].map(side => `linear-gradient(to ${side}, var(--kairo-ink-muted) var(--line), transparent var(--line))`).join(),
	backgroundSize: 'var(--cell) var(--cell)',
}

export function categoryColor(category?: string) {
	if (!category) {
		return 'oklch(0.92 0.025 85)'
	}
	let hue = 0
	for (const char of category) {
		hue = (hue * 31 + char.codePointAt(0)!) % 360
	}
	return `oklch(0.9 0.06 ${hue})`
}

/** Seen from an angle, a piece turned to its other side is its own mirror image. */
export function isMirrored(tile: Pick<Tile, 'direction' | 'plot' | 'turned' | 'variant' | 'w'>, piece: Pick<PlannerPiece, 'cycle' | 'w'>) {
	if (tile.plot)
		return false
	if (tile.direction !== undefined && piece.cycle)
		return (tile.direction - Number(piece.cycle[0])) % 2 !== 0
	return tile.turned || tile.w !== piece.w || (piece.cycle === 'ab' && tile.variant === 1)
}

export function orientationMark(tile: Pick<Tile, 'direction' | 'turned' | 'variant'>) {
	if (tile.direction !== undefined)
		return ['↑', '→', '↓', '←'][tile.direction]
	if (tile.variant !== undefined)
		return String(tile.variant + 1)
	return tile.turned ? '↻' : undefined
}

export const BLOCKED = 'bg-kairo-ink-muted/45'

/** A few blocked cells, such as stairs, say what they are. The rest of a map's edge is only explained once. */
export function namesBlocked({ blocked, id }: Preset) {
	return blocked.length < 50 || id.startsWith('cave-')
}

interface Patch extends Rect { label: string }

/** Joins neighboring cells with the same label into rectangles, since a map can have thousands of cells. */
export function patches(cells: Preset['blocked']): Patch[] {
	const rows: Patch[] = []
	for (const { label, x, y } of cells.toSorted((a, b) => a.y - b.y || a.x - b.x)) {
		const last = rows.at(-1)
		if (last && last.label === label && last.y === y && last.x + last.w === x) {
			last.w++
		}
		else {
			rows.push({ h: 1, label, w: 1, x, y })
		}
	}
	const open = new Map<string, Patch>()
	return rows.filter((row) => {
		const column = `${row.label} ${row.x} ${row.w}`
		const above = open.get(column)
		if (above && above.y + above.h === row.y) {
			above.h++
			return false
		}
		open.set(column, row)
		return true
	})
}

/** The grounds to paint. What blocks a cell matters more than the ground under it. */
export function groundPatches({ blocked, marks = [], w }: Preset, legend: Map<string, string>) {
	const covered = new Set(blocked.map(({ x, y }) => y * w + x))
	return patches(marks
		.filter(({ x, y }) => !covered.has(y * w + x))
		.map(cell => legend.has(readableGround(cell.label)) ? { ...cell, label: readableGround(cell.label) } : cell))
}

/** What blocked cells say, where it is short enough to fit on them. */
export function blockedName(label: string, named: boolean) {
	const name = label.split(' · ')[0]!
	return (named || name.length === 1) && name.length <= 4 ? name : ''
}

const groundColors: [RegExp, string][] = [
	[/^(?!.*地板).*[海河湖水]/, 'bg-kairo-sky/30'],
	[/道路|通道|走廊|已铺/, 'bg-kairo-amber/30'],
	[/[坡沼草]/, 'bg-kairo-emerald/25'],
	[/港/, 'bg-kairo-violet/25'],
	[/高地1/, 'bg-kairo-violet/20'],
	[/高地2/, 'bg-kairo-violet/40'],
	[/高地3/, 'bg-kairo-violet/60'],
	[/需/, 'bg-kairo-ink/20'],
	[/未/, 'bg-kairo-ink/10'],
]
const spareColors = ['bg-kairo-amber/20', 'bg-kairo-violet/25', 'bg-kairo-rose/25', 'bg-kairo-emerald/25', 'bg-kairo-sky/25']

/** Colors for the grounds that cover enough of the map to need one. The rest are written on their cells. */
export function groundLegend(terrain: Preset | undefined, all = false) {
	const legend = new Map<string, string>()
	const groups = Map.groupBy(terrain?.marks ?? [], cell => readableGround(cell.label))
	let spare = 0
	for (const [label, cells] of groups) {
		if (all || terrain?.heights || cells.length >= 8) {
			const known = groundColors.find(([pattern]) => pattern.test(label))?.[1] ?? (label === terrain?.obstacle?.label ? 'bg-kairo-ink/15' : undefined)
			legend.set(label, known ?? spareColors[spare++ % spareColors.length]!)
		}
	}
	if (terrain && !namesBlocked(terrain)) {
		legend.set('不能放', BLOCKED)
	}
	return legend
}

/** The part of a board a small picture shows: what is built with some room around it, or the whole empty map. */
export function highlight({ grid, tiles }: { grid: Board['grid'], tiles: Rect[] }): Rect {
	if (tiles.length === 0) {
		return { ...grid, x: 0, y: 0 }
	}
	const span = (from: number, to: number, least: number, limit: number) => {
		const size = Math.min(limit, Math.max(least, to - from + 2))
		return [Math.max(0, Math.min(limit - size, Math.round((from + to - size) / 2))), size] as const
	}
	const [x, w] = span(Math.min(...tiles.map(tile => tile.x)), Math.max(...tiles.map(tile => tile.x + tile.w)), 12, grid.w)
	const [y, h] = span(Math.min(...tiles.map(tile => tile.y)), Math.max(...tiles.map(tile => tile.y + tile.h)), 8, grid.h)
	return { h, w, x, y }
}

/** The part that floors of one size share in a picture: all that is built, zoned or dug on any of them, or the whole map once that covers most of it. */
export function partToShow(floors: (Board & { clearance?: Rect[] })[]): Rect {
	const { grid } = floors[0]!
	// The edges of the station floor show the spans the player chose for its sections.
	if (floors.some(floor => floor.sections?.length))
		return { ...grid, x: 0, y: 0 }
	const part = highlight({
		grid,
		tiles: floors.flatMap(({ clearance = [], obstacles, open, preset, terrain, tiles, zones }) => {
			const initial = resolveAreas(preset, [])
			const obstacle = preset?.obstacle
			const cleared = obstacle && !obstacle.locked && !obstacles ? preset?.marks?.filter(cell => cell.label === obstacle.label) : []
			return [
				...clearance,
				...tiles,
				...zones,
				...preset?.areas?.flatMap(({ id, rects }) => open?.includes(id) && !initial.includes(id) ? rects : []) ?? [],
				...cleared?.map(({ x, y }) => ({ h: 1, w: 1, x, y })) ?? [],
				...Object.keys(terrain ?? {}).map(i => ({ h: 1, w: 1, x: Number(i) % grid.w, y: Math.floor(Number(i) / grid.w) })),
			]
		}),
	})
	return part.w * part.h > grid.w * grid.h / 2 ? { ...grid, x: 0, y: 0 } : part
}

function middle(cells: Point[]) {
	const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
	return { x: mean(cells.map(cell => cell.x)), y: mean(cells.map(cell => cell.y)) }
}

/** Where a map too large for the view opens: on what is already built, else on the land that can be built on. */
export function homeCell({ grid, open, preset, tiles }: Board, anchor: Game['layoutAnchor']): Point {
	if (tiles.length > 0) {
		return middle(tiles.map(({ h, w, x, y }) => ({ x: x + w / 2, y: y + h / 2 })))
	}
	if (preset?.id === 'pyramid') {
		return { x: grid.w / 2, y: grid.h }
	}
	// The plot the park starts with, at the bottom of its map.
	if (preset?.id === 'park-grow') {
		return { x: 44, y: 62 }
	}
	if (preset && anchor === 'bottom-right') {
		return { x: grid.w, y: grid.h }
	}
	if (isResort(preset)) {
		return middle(preset!.marks!.filter(({ label }) => label.startsWith('港口')))
	}
	const hidden = new Set(preset?.blocked.map(cell => cell.y * grid.w + cell.x))
	for (const area of preset?.areas ?? []) {
		for (const box of open?.includes(area.id) ? [] : area.rects) {
			for (let y = box.y; y < box.y + box.h; y++) {
				for (let x = box.x; x < box.x + box.w; x++) {
					hidden.add(y * grid.w + x)
				}
			}
		}
	}
	const free = Array.from({ length: grid.w * grid.h }, (_, i) => i).filter(i => !hidden.has(i))
	return free.length > 0
		? middle(free.map(i => ({ x: i % grid.w + 0.5, y: Math.floor(i / grid.w) + 0.5 })))
		: { x: grid.w / 2, y: grid.h / 2 }
}
