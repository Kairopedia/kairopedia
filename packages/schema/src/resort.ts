import type { Preset, Rect } from './grid.ts'
import type { Piece } from './station.ts'

import { covers, overlaps } from './grid.ts'
import { directions } from './station.ts'

// 判定依据见 packages/data/layout-placement.md 的南国度假岛物语一节。
type Cell = Pick<Rect, 'x' | 'y'>

/** What the opening maps are written with. A dot is sand, which carries no mark. */
export const resortGround: Record<string, string> = {
	'"': '草丛',
	'-': '道路（海上）',
	'=': '道路',
	'H': '工作人员居所',
	'P': '港口',
	'p': '港口（海上）',
	'~': '海面',
}

/** Catalog keys by facility id. A pair stands for every id from one to the other. */
function keys(...ids: ([first: number, last: number] | number)[]) {
	return ids.flatMap((id) => {
		const [first, last] = typeof id === 'number' ? [id, id] : id
		return Array.from({ length: last - first + 1 }, (_, i) => `facility:facility-f${first + i}`)
	})
}

const [port, airport, arch] = keys(19, 37, 103) as [string, string, string]
// chips.txt 的 FLAG_ROAD_CHECK。花、观赏树、海底设施和烟花不查。
const visited = new Set(keys(19, 21, [27, 28], [36, 44], [47, 53], [56, 64], [77, 85], [87, 111], [114, 126], 132, 137, 140, [142, 143]))
// 港口、住宿和工作人员居所
const refused = new Set(keys(19, 28, [39, 40], 52, 56, 78))
// 桥、道路
const wide = new Set(keys(16, 20))
// 桥、栈桥、沙滩，草丛上放不了
const seaside = new Set(keys([16, 17], 22))
// 步行道、道路、沙滩，放在海面上算已经填海
const filling = new Set(keys(1, 20, 22))
// 除了填海，只有桥和栈桥能让客人走过海面。
const seaPaths = new Set([...filling, ...keys(16, 17)])
// 步行道、道路、住宿、机场和工作人员居所，栈桥上放不了，离海面要隔一格
const inland = new Set(keys(1, 20, 28, 37, [39, 40], 52, 78))

// Where doors are along the side a building faces, counted in cells from its right or lower end.
const doors = new Map<string, readonly number[]>([
	...keys(19, 38, 104).map(key => [key, [0]] as const),
	...keys(28, [36, 37], [41, 44], 60, 64, 85, 105, 114).map(key => [key, [1]] as const),
	...keys([39, 40], 47, 52, [56, 58], 61, [77, 82], 84, 99, [106, 108], 111, [122, 123]).map(key => [key, [0, 1]] as const),
])

export function isResort(preset?: Preset) {
	return ['central', 'rolling', 'south'].includes(preset?.layer ?? '')
}

// Models without doors still have a rotateFlag. Directions 0–3 in chips.txt
// correspond to down, left, up and right on the planner.
const fourSides = new Set(keys(21, 22, 48, 53, 59, [62, 63], 83, [87, 91], 94, 97, [100, 102], 110, 115, 116, [118, 120]))
const leftUp = new Set(keys(19, 93, 103))
const downRight = new Set(keys(98, 109, 117, 137, 140, 142, 143))

export function resortFacings(key: string) {
	if (leftUp.has(key))
		return [3, 0]
	if (downRight.has(key))
		return [2, 1]
	return doors.has(key) || fourSides.has(key) ? [2, 3, 0, 1] : []
}

/** How many cells a piece moves at a time. Roads and bridges keep to every other one. */
export function stepOf(preset: Preset | undefined, key: string) {
	return isResort(preset) && wide.has(key) ? 2 : 1
}

/** The cells in front of a building's doors. */
export function doorsteps(preset: Preset | undefined, { direction = 2, h, key, w, x, y }: Piece): Cell[] {
	const [dx, dy] = directions[direction]!
	return ((isResort(preset) && doors.get(key)) || []).map((door) => {
		const along = key === airport && (direction === 1 || direction === 2) ? 2 : door
		return {
			x: dx ? (dx > 0 ? x + w : x - 1) : x + w - 1 - along,
			y: dy ? (dy > 0 ? y + h : y - 1) : y + h - 1 - along,
		}
	})
}

/** The port a new game starts with. */
function firstPort({ marks }: Preset): Piece {
	const { x, y } = marks!.find(({ label }) => label.startsWith('港口'))!
	return { direction: 3, h: 3, key: port, w: 3, x, y }
}

/** The island as it stands. A port the player puts down is the first one, moved. */
export function resortMap(preset: Preset, tiles: Piece[]): Preset {
	return tiles.some(({ key }) => key === port)
		? { ...preset, marks: preset.marks!.flatMap(mark => mark.label === '港口' ? [] : mark.label.startsWith('港口') ? [{ ...mark, label: '海面' }] : [mark]) }
		: preset
}

/** The sea under a piece and in the cells around it, less what the player has filled in. */
function seaNear({ marks }: Preset, tiles: Piece[], { h, w, x, y }: Rect) {
	const box = { h: h + 2, w: w + 2, x: x - 1, y: y - 1 }
	return marks!.filter(mark => covers(box, mark.x, mark.y) && mark.label.includes('海')
		&& !tiles.some(tile => filling.has(tile.key) && covers(tile, mark.x, mark.y)))
}

/** Whether a port has land along its door and shallow water, the sea that touches land, along the other side. */
function onShore(preset: Preset, tiles: Piece[], tile: Piece) {
	const { h, w } = preset
	const { direction, x, y } = tile
	const sea = seaNear(preset, tiles, tile)
	const isSea = (x: number, y: number) => sea.some(cell => cell.x === x && cell.y === y)
	const touchesLand = (x: number, y: number) => [-1, 0, 1].some(dy => [-1, 0, 1].some(dx =>
		x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h && !isSea(x + dx, y + dy)))
	return [0, 1, 2].every(i => direction === 0
		? !isSea(x + i, y) && isSea(x + i, y + 2) && touchesLand(x + i, y + 2)
		: !isSea(x, y + i) && isSea(x + 2, y + i) && touchesLand(x + 2, y + i))
}

export function resortError(preset: Preset, tiles: Piece[], tile: Piece) {
	const { direction, key, x, y } = tile
	if (key === port) {
		if (tiles.some(other => other.key === port))
			return '岛上只能有一个港口，请移动已有的港口。'
		return onShore(preset, tiles, tile)
			? undefined
			: `港口${direction === 0 ? '上边一行要在陆地上，下边一行' : '左边一列要在陆地上，右边一列'}要在紧挨陆地的海面上。`
	}
	if (!tiles.some(other => other.key === port) && overlaps(tile, firstPort(preset))) {
		return '这里是开局的港口。要用这块地，先选「港口」放到别处。'
	}
	if (wide.has(key) && (x % 2 || y % 2)) {
		return '道路和桥要对齐两格一组的大格，挪一下就会对上。'
	}
	if (seaside.has(key) && preset.marks!.some(mark => mark.label === '草丛' && covers(tile, mark.x, mark.y))) {
		return '草丛上放不了桥、栈桥和沙滩，可以铺道路或步行道。'
	}
	if (inland.has(key) && seaNear(preset, tiles, tile).some(cell => !filling.has(key) || !covers(tile, cell.x, cell.y))) {
		return '离海面要隔一格。往里挪，或者先在旁边的海面上放「沙滩」。'
	}
	return undefined
}

/** Moving reclaimed land can expose the sea beside an otherwise valid building. */
export function losesShore(preset: Preset, tiles: Piece[], index: number, replacement?: Piece, conflicts?: ReadonlySet<Piece>) {
	const old = tiles[index]!
	if (!filling.has(old.key) || conflicts?.has(old))
		return false
	if (replacement && old.x === replacement.x && old.y === replacement.y && old.w === replacement.w && old.h === replacement.h)
		return false
	const nearby = { h: old.h + 2, w: old.w + 2, x: old.x - 1, y: old.y - 1 }
	const remaining = tiles.filter((tile, i) => i !== index && !conflicts?.has(tile))
	if (replacement)
		remaining.push(replacement)
	return remaining.some(tile => tile !== replacement && overlaps(nearby, tile) && (inland.has(tile.key) || tile.key === port)
		&& resortError(preset, remaining.filter(t => t !== tile), tile)
		&& !resortError(preset, tiles.filter(t => t !== tile && !conflicts?.has(t)), tile))
}

/** The pieces visitors can't walk to from the port, and why. */
export function findStranded<T extends Piece>(preset: Preset | undefined, tiles: T[]): Map<T, string> {
	if (!preset || !isResort(preset)) {
		return new Map()
	}
	const { blocked, h, marks, w } = resortMap(preset, tiles)
	const at = ({ x, y }: Cell) => x >= 0 && y >= 0 && x < w && y < h ? y * w + x : -1
	const cellsOf = ({ h, w, x, y }: Rect) => Array.from({ length: h * w }, (_, i) => ({ x: x + i % w, y: y + Math.floor(i / w) }))
	const around = ({ x, y }: Cell) => directions.map(([dx, dy]) => ({ x: x + dx, y: y + dy }))

	// What lies on top of each cell.
	const top = new Map([...marks!, ...blocked].map(cell => [at(cell), cell.label]))
	for (const tile of tiles) {
		const crossesSea = seaPaths.has(tile.key)
		const label = crossesSea || tile.key === arch ? '道路' : tile.key === port || tile.key === airport ? '港口' : tile.key
		for (const i of cellsOf(tile).map(at)) {
			top.set(i, !crossesSea && top.get(i)?.includes('海') ? '海面' : label)
		}
	}
	const walkable = (i: number) => i >= 0 && [undefined, '港口', '道路', '道路（海上）'].includes(top.get(i))

	const start = tiles.find(({ key }) => key === port) ?? firstPort(preset)
	const [step] = doorsteps(preset, start) as [Cell]
	const [dx, dy] = directions[start.direction ?? 3]!
	const reached = new Set([at({ x: step.x - dx, y: step.y - dy })])
	// The set grows while it is walked through.
	for (const i of reached) {
		for (const next of around({ x: i % w, y: Math.floor(i / w) }).map(at)) {
			if (walkable(next)) {
				reached.add(next)
			}
		}
	}

	return new Map(tiles.flatMap((tile): [T, string][] => {
		// A door has to open onto a path. Nobody walks in from inside a port or an airport.
		const near = doors.has(tile.key) ? doorsteps(preset, tile).map(at).filter(i => top.get(i) !== '港口') : cellsOf(tile).flatMap(around).map(at)
		if (!visited.has(tile.key) || near.some(i => reached.has(i))) {
			return []
		}
		const place = doors.has(tile.key) ? '门口' : '旁边'
		const reason = near.some(walkable) ? `${place}的路走不到港口` : `${place}没有路或沙滩`
		const result = refused.has(tile.key) ? '游戏里建不了' : tile.key === airport ? '客人走不过去' : '魅力会变成 1'
		return [[tile, `${reason}，${result}。`]]
	}))
}
