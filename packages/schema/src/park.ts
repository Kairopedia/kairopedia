import type { Preset, Rect, TerrainEdits } from './grid.ts'

import { parkOutline } from './park-outline.ts'

export interface Plot { body: number[], gate: number[] }
type Ride = Rect & { direction?: number, key: string, plot?: Plot }

// Facility.txt links Attraction IDs to the body and entrance BuildCommands.
// Switch x runs down the planner; local offsets use the width of the whole group.
const tracks = [1, 2, 3, 4, 5, 9, 10, 11, 12, 13, 32]
const zones = [21, 22, 23, 24, 25, 26]
export const parade = 'facility:park-91'
export const bridge = 'facility:park-328'
export const stand = 'facility:park-92'

function numberOf(key: string) {
	return Number(key.replace('facility:facility-', ''))
}

export function parkKind(key: string) {
	const id = numberOf(key)
	if (tracks.includes(id) || key === parade)
		return 'track'
	if (zones.includes(id))
		return 'zone'
	if (id === 20 || id === 27)
		return 'fixed'
	return undefined
}

export function parkTemplate(key: string): Ride | undefined {
	const kind = parkKind(key)
	if (!kind)
		return
	const id = numberOf(key)
	const w = kind === 'zone' ? 6 : id === 9 || id === 27 ? 3 : id === 20 ? 7 : 4
	const h = kind === 'zone' ? 8 : id === 20 ? 7 : id === 27 ? 5 : 4
	const count = w * (h - 2)
	let body = Array.from({ length: count }, (_, i) => i)
	if (kind === 'track') {
		const path = parkOutline([], 0, count - 1, w, h, key === parade, [])
		if (typeof path === 'string')
			throw new TypeError(path)
		body = path
	}
	if (key === parade)
		body = body.map(i => i + 2 * w)
	if (id === 20)
		body = body.filter(i => (i % w >= 1 && i % w <= 5) || i === count - 1)
	const gate = Array.from({ length: 2 * w }, (_, i) => key === parade ? i : count + i)
	return { h, key, plot: { body, gate }, w, x: 0, y: 0 }
}

/** Rotate the actual group, including extensions and gaps, around its local origin. */
export function turnRide(ride: Ride, direction: number) {
	let { h, plot, w } = ride
	for (let n = (direction - (ride.direction ?? 2) + 4) % 4; n > 0; n--) {
		const turn = (i: number) => i % w * h + h - 1 - Math.floor(i / w)
		plot = { body: plot!.body.map(turn), gate: plot!.gate.map(turn) }
		;[w, h] = [h, w]
	}
	return { direction, h, plot: plot!, w }
}

export function plotCells(tile: Rect & { plot?: Plot }, width: number, cells?: number[]) {
	const local = cells ?? (tile.plot ? [...tile.plot.body, ...tile.plot.gate] : Array.from({ length: tile.w * tile.h }, (_, i) => i))
	return local.map(i => (tile.y + Math.floor(i / tile.w)) * width + tile.x + i % tile.w)
}

export function validPlot(tile: Ride) {
	const { h, plot, w } = tile
	if (!plot)
		return !parkKind(tile.key)
	const template = parkTemplate(tile.key)
	if (!template || !Array.isArray(plot.body) || !Array.isArray(plot.gate) || plot.body.length < template.plot!.body.length || plot.gate.length !== template.plot!.gate.length)
		return false
	const cells = [...plot.body, ...plot.gate]
	if (cells.length > w * h || new Set(cells).size !== cells.length || !cells.every(i => Number.isInteger(i) && i >= 0 && i < w * h))
		return false
	if (!cells.some(i => i < w) || !cells.some(i => i >= w * (h - 1)) || !cells.some(i => i % w === 0) || !cells.some(i => i % w === w - 1))
		return false
	// Expansion shifts the local origin, but the entrance and track head move together.
	const base = turnRide(template, tile.direction ?? 2)
	const dx = plot.gate[0]! % w - base.plot.gate[0]! % base.w
	const dy = Math.floor(plot.gate[0]! / w) - Math.floor(base.plot.gate[0]! / base.w)
	const matches = (i: number, j: number) => i % base.w + dx === j % w && Math.floor(i / base.w) + dy === Math.floor(j / w)
	if (!base.plot.gate.every((i, n) => matches(i, plot.gate[n]!)))
		return false
	const kind = parkKind(tile.key)
	if (kind === 'track') {
		return matches(base.plot.body[0]!, plot.body[0]!)
			&& plot.body.every((i, n) => parkNeighbors(tile, i).includes(plot.body.at(n - 1)!))
	}
	if (!base.plot.body.every((i, n) => matches(i, plot.body[n]!)))
		return false
	if (kind === 'fixed')
		return plot.body.length === base.plot.body.length
	const body = new Set(plot.body)
	return connectedCells(tile, body, [plot.body[0]!]).size === body.size
}

export function developed(preset: Preset, i: number, edits?: TerrainEdits) {
	return preset.id !== 'park-grow' || edits?.[i] !== undefined || (i % preset.w >= 34 && i % preset.w < 54 && i >= 54 * preset.w)
}

export function parkNeighbors({ h, w }: Pick<Rect, 'h' | 'w'>, i: number) {
	const cells = [i - w, i + w]
	if (i % w > 0)
		cells.push(i - 1)
	if (i % w < w - 1)
		cells.push(i + 1)
	return cells.filter(j => j >= 0 && j < w * h)
}

function connectedCells(grid: Pick<Rect, 'h' | 'w'>, cells: Set<number>, seeds: number[]) {
	const connected = new Set(seeds)
	for (const i of connected) {
		for (const j of parkNeighbors(grid, i)) {
			if (cells.has(j))
				connected.add(j)
		}
	}
	return connected
}

export function connectedGround(preset: Preset, cells: Set<number>) {
	return connectedCells(preset, cells, [...cells].filter(i => developed(preset, i) || parkNeighbors(preset, i).some(j => developed(preset, j))))
}

export function parkGround(preset: Preset, edits: TerrainEdits | undefined, rect: Rect, tool: string): string | TerrainEdits {
	const { w } = preset
	const cells = plotCells(rect, w)
	const next = { ...edits }
	const develop = tool === 'develop' || tool === 'equipped'
	if (develop) {
		if (cells.some(i => developed(preset, i, edits)))
			return '仅圈选尚未开拓的地块。'
		if (tool !== 'equipped' && cells.some(i => i % w < 10 || i % w >= 74 || i < 25 * w))
			return '此处需要工人装备。'
		if (!cells.some(i => parkNeighbors(preset, i).some(j => developed(preset, j, edits))))
			return '请紧贴已开拓地面圈选。'
	}
	for (const i of cells) {
		if (!develop && !developed(preset, i, edits))
			return '请先开拓用地。'
		next[i] = tool === 'road' ? 329 : 1
	}
	return next
}

export function hasCrossing(tiles: Ride[], index: number, width: number) {
	const ride = tiles[index]!
	if (!ride.plot)
		return false
	const body = new Set(plotCells(ride, width, ride.plot.body))
	return tiles.some(t => (t.key === bridge || t.key === stand) && body.has((t.y + 1) * width + t.x))
}

export function parkConflict(preset: Preset, terrain: TerrainEdits | undefined, tiles: Ride[], tile: Ride, ignore?: number) {
	const { w } = preset
	if (ignore !== undefined && (tile.x !== tiles[ignore]!.x || tile.y !== tiles[ignore]!.y || tile.direction !== tiles[ignore]!.direction) && hasCrossing(tiles, ignore, w))
		return '请先移开轨道上的桥或看台。'
	if (tile.x < 0 || tile.y < 0 || tile.x + tile.w > w || tile.y + tile.h > preset.h)
		return '设施超出地图。'
	const cells = plotCells(tile, w)
	if (cells.some(i => !developed(preset, i, terrain)))
		return '请先开拓用地。'
	const occupied = new Set(cells)
	const crossing = tile.key === bridge || tile.key === stand
	let linked = false
	for (const [index, other] of tiles.entries()) {
		if (index === ignore && (!tile.plot || (tile.x === other.x && tile.y === other.y)))
			continue
		const common = plotCells(other, w).filter(i => occupied.has(i))
		if (!common.length)
			continue
		const span = crossing ? tile : other
		const ride = crossing ? other : tile
		if ((span.key === stand ? ride.key === parade : span.key === bridge && [2, 9, 11, 13].includes(numberOf(ride.key))) && common.length === 1 && common[0] === (span.y + 1) * w + span.x && ride.plot && plotCells(ride, w, ride.plot.body).includes(common[0])) {
			linked = true
			continue
		}
		return index === ignore ? '整组搬移不能压住原占地。' : '选区与已有设施或出入口重叠。'
	}
	if (crossing && !linked)
		return tile.key === stand ? '看台中格须跨游行路线。' : '桥中格须跨卡丁车、滑冰场、冒险船或潜水艇轨道。'
	return undefined
}

export function extendPark(preset: Preset, terrain: TerrainEdits | undefined, tiles: Ride[], index: number, start: number, end: number): Ride | string {
	const tile = tiles[index]!
	const { h, w } = preset
	const gate = plotCells(tile, w, tile.plot!.gate)
	const body = plotCells(tile, w, tile.plot!.body)
	if (!body.includes(start))
		return '请从原轨道或区域内开始拖选。'
	const track = parkKind(tile.key) === 'track'
	const left = Math.min(start % w, end % w)
	const right = Math.max(start % w, end % w)
	const top = Math.floor(Math.min(start, end) / w)
	const bottom = Math.floor(Math.max(start, end) / w)
	if (left === right || top === bottom)
		return '选区宽高都至少为 2 格。'
	const patch: number[] = []
	for (let y = top; y <= bottom; y++) {
		for (let x = left; x <= right; x++) {
			if (!track || x === left || x === right || y === top || y === bottom)
				patch.push(y * w + x)
		}
	}
	const other = tiles.filter((_, i) => i !== index)
	const taken = new Set([...gate, ...other.flatMap(t => plotCells(t, w))])
	if (!track) {
		const old = new Set(body)
		let hits = 0
		for (const i of patch) {
			if (i !== start)
				hits += [i, i - w, i + w, ...(i % w ? [i - 1] : []), ...(i % w < w - 1 ? [i + 1] : [])].filter(j => old.has(j)).length
		}
		if (hits < 3)
			return '选区与原区域接触不足，请多选几格。'
	}
	if (patch.some(i => taken.has(i) || !developed(preset, i, terrain)))
		return '选区经过未开拓地块、其他设施或出入口。'
	const next = track ? parkOutline(body, start, end, w, h, tile.key === parade, gate, tile.direction) : [...body, ...patch]
	if (typeof next === 'string')
		return next
	const unique = [...new Set(next)]
	if (gate.some(i => unique.includes(i)))
		return '轮廓与出入口冲突。'
	if (body.some(i => taken.has(i) && !unique.includes(i)))
		return '请先移开轨道上的桥或看台。'
	const all = [...unique, ...gate]
	const xs = all.map(i => i % w)
	const ys = all.map(i => Math.floor(i / w))
	const x = Math.min(...xs)
	const y = Math.min(...ys)
	const width = Math.max(...xs) - x + 1
	const local = (i: number) => (Math.floor(i / w) - y) * width + i % w - x
	const result = { ...tile, h: Math.max(...ys) - y + 1, plot: { body: unique.map(local), gate: gate.map(local) }, w: width, x, y }
	if (!validPlot(result))
		return '扩建后的轮廓不完整，请重新选择范围。'
	return parkConflict(preset, terrain, other, result) ?? result
}
