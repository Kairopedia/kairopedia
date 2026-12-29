import type { Preset, TerrainEdits } from './grid.ts'
import type { Piece } from './station.ts'

import { caveError, caveSizeError } from './cave.ts'
import { cruiseError, cruiseLandings } from './cruise.ts'
import { covers, grounded, overlaps, supported } from './grid.ts'
import { isResort, resortError, resortFacings } from './resort.ts'
import { arcadeFloor, arcadeMachine, localDirections, rotationCycle } from './rotation.ts'
import { directions, isStation, stationError, stationFootprints, stationNeighbor } from './station.ts'

interface Board { preset?: Preset, terrain?: TerrainEdits, tiles: Piece[] }
interface Floor extends Board { above?: Floor, preset: Preset }
interface Plan extends Board { layers?: Board[] }

// A station floor must be opened explicitly. Decks and cave levels exist in
// the selected map even before the user has edited their first tile there.
function neighbor(plan: Plan, presets: Preset[], delta: number): Floor | undefined {
	const p = plan.preset!
	if (isStation(p)) {
		const layer = stationNeighbor(p, delta)
		const saved = plan.layers?.find(board => board.preset?.layer === layer)
		return saved?.preset && { ...saved, preset: saved.preset }
	}
	const decks = p.insert ? presets.filter(other => other.h === p.h && other.insert) : []
	const preset = p.id.startsWith('cave-')
		? presets.find(other => other.id === `cave-${p.origin!.y - delta}`)
		: decks[decks.findIndex(other => other.id === p.id) + delta]
	if (!preset)
		return
	const saved = plan.layers?.find(board => board.preset?.id === preset.id)
	// A stair may itself depend on another stair. Include the first empty
	// floor's actual terrain, but nothing above it can affect this chain.
	const above = delta > 0 && saved?.tiles.length ? neighbor(plan, presets, delta + 1) : undefined
	return { above, preset, terrain: saved?.terrain, tiles: saved?.tiles ?? [] }
}

/** The ways a piece can face on this map, the usual one first. Most pieces only swap their sides. */
export function facings(preset: Preset | undefined, key: string, size?: Pick<Piece, 'h' | 'w'>): number[] {
	if (isStation(preset))
		return Array.from(rotationCycle('station-manager', key) ?? '', Number)
	const ways = isResort(preset) ? resortFacings(key) : []
	// Rectangular resort buildings are wider than tall when facing up or down.
	return size && size.w !== size.h ? ways.filter(d => d % 2 === Number(size.w < size.h)) : ways
}

const lift = 'facility:facility-c124'

export function alignedLift(plan: Plan, tile: Piece) {
	if (!plan.preset || !isStation(plan.preset) || tile.key !== lift)
		return tile
	const end = neighbor(plan, [], -1)?.tiles.find(t => t.key === lift && covers(t, tile.x + 1, tile.y + 1))
	if (!end || (tile.x === end.x && tile.y === end.y))
		return tile
	// Check the selected upper cells before snapping to the reserved end. On failure
	// the unsnapped tile still conflicts with that reservation in structureError.
	if (stationError({ preset: plan.preset, tiles: [end] }, neighbor(plan, [], 1), tile))
		return tile
	if (plan.tiles.some((t) => {
		const up = stationFootprints(t)?.upper
		return up && overlaps(up, tile)
	})) {
		return tile
	}
	return { ...tile, x: end.x, y: end.y }
}

export function reserved(plan: Plan, presets: Preset[], ignore?: number) {
	const preset = plan.preset
	const station = isStation(preset)
	if (!preset || (!station && !preset.insert))
		return []
	const lower = neighbor(plan, presets, -1)
	const landings = !station && lower?.tiles.length
		? cruiseLandings(lower.tiles, {
				above: neighbor(plan, presets, 1),
				preset,
				tiles: ignore === undefined ? plan.tiles : plan.tiles.filter((_, i) => i !== ignore),
			})
		: undefined
	const cells = lower?.tiles.flatMap((t) => {
		const up = station && stationFootprints(t)?.upper
		return (up ? [up] : landings?.get(t) ?? []).map(rect => ({ ...rect, label: '下层梯位', source: t }))
	}) ?? []
	if (station) {
		plan.tiles.forEach((t, i) => {
			const area = stationFootprints(t)?.lower
			if (area && i !== ignore)
				cells.push({ ...area, label: '梯前', source: t })
		})
	}
	return cells
}

export function structureError(plan: Plan, presets: Preset[], tile: Piece, ignore?: number): string | undefined {
	const { preset } = plan
	if (!preset)
		return
	const ways = localDirections(plan, tile, ignore)
	if (ways && (!ways.length || (tile.direction !== undefined && !ways.includes(tile.direction))))
		return preset.layer === 'arcade' ? '机台正面需要留一格地板。' : '斜坡前方须高一层，后方须同高或低一层。'
	const tiles = plan.tiles.filter((_, i) => i !== ignore)
	if (preset.layer === 'arcade' && !arcadeFloor.test(tile.key)) {
		for (const machine of tiles) {
			if (machine.direction === undefined || !arcadeMachine(machine.key))
				continue
			const [dx, dy] = directions[machine.direction]!
			if (covers(tile, machine.x + dx, machine.y + dy))
				return '这里会挡住已有机台的正面，请留一格地板。'
		}
	}
	if (preset.id === 'pyramid') {
		if (!supported(tiles, tile, preset.h))
			return '请先在建筑下方每一列放置支撑。'
		if (ignore !== undefined && plan.tiles[ignore] !== tile && losesSupport(plan, ignore, tile))
			return '移动后上方会失去支撑。'
		return
	}
	if (isResort(preset))
		return resortError(preset, tiles, tile)
	const current = { preset, terrain: plan.terrain, tiles }
	if (preset.id.startsWith('cave-')) {
		const source = ignore === undefined ? undefined : plan.tiles[ignore]
		return caveSizeError(tile) ?? caveError(current, neighbor(plan, presets, 1), neighbor(plan, presets, -1), tile, source)
	}
	const station = isStation(preset)
	if (!station && !preset.insert)
		return
	const upper = neighbor(plan, presets, 1)
	const area = station ? stationFootprints(tile)?.lower ?? tile : tile
	// Connecting a ship stair can restore the validity of an adjacent pair.
	const clearance = station ? reserved(plan, presets, ignore) : reserved({ ...plan, tiles: [...tiles, tile] }, presets)
	for (const cell of clearance) {
		if (!overlaps(area, cell))
			continue
		const t = cell.source
		if (cell.label === '下层梯位' && tile.key === t.key && tile.x === t.x && tile.y === t.y
			&& (!station || (tile.key === lift && (tile.direction ?? 1) === (t.direction ?? 1)))) {
			// A lower lift reserves its upper end here. A new segment may connect only one end.
			if (station && ignore === undefined && upper?.tiles.some(other => other.key === lift && covers(other, tile.x + 1, tile.y + 1)))
				return '电梯只能接续一端，不能连接两部已有电梯。'
			continue
		}
		return `不能占用${cell.label}。`
	}
	if (!station)
		return cruiseError(current, upper, tile)
	const error = stationError(current, upper, tile)
	if (error)
		return error
	const up = stationFootprints(tile)?.upper
	if (up && tiles.some((t) => {
		const other = stationFootprints(t)?.upper
		return other && overlaps(up, other)
	})) {
		return '上层梯位重叠。'
	}
	return undefined
}

export function losesSupport(plan: Board, index: number, replacement?: Piece) {
	if (plan.preset?.id !== 'pyramid')
		return false
	const remaining = plan.tiles.filter((_, i) => i !== index)
	if (replacement)
		remaining.push(replacement)
	const h = plan.preset.h
	const before = grounded(plan.tiles, h)
	const after = grounded(remaining, h)
	return remaining.some(t => t !== replacement && before.has(t) && !after.has(t))
}
