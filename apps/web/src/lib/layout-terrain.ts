import type { Game } from '@kairopedia/schema'
import type { Preset, Rect, TerrainEdits } from '@kairopedia/schema/grid'

import type { Board } from '@/lib/layout-plan'

import { covers, editHeight, landOpen, SEA } from '@kairopedia/schema/grid'

export const toolLabels = {
	clear: '拆路 / 填水',
	drain: '局部清河',
	lower: '降低',
	raise: '升高',
	reclaim: '填海',
	restore: '恢复水面',
	road: '铺路',
	water: '挖水',
}
export type TerrainTool = keyof typeof toolLabels

export function terrainTools({ obstacles, preset }: Board): TerrainTool[] {
	if (preset?.heights)
		return ['road', 'water', 'clear', 'raise', 'lower']
	if (preset?.id.startsWith('island-'))
		return ['reclaim', 'restore']
	if (preset?.layer === 'camp' && obstacles && !preset.obstacle?.locked)
		return ['drain', 'restore']
	return []
}

function townCells(preset: Preset) {
	const cells = preset.heights!.slice()
	for (const mark of preset.marks ?? []) {
		const i = mark.y * preset.w + mark.x
		cells[i] = cells[i]! + (mark.label.startsWith('水域') ? 200 : mark.label.startsWith('道路') ? 100 : 0)
	}
	return cells
}

function eachCell(rect: Rect, w: number, visit: (i: number) => void) {
	for (let y = rect.y; y < rect.y + rect.h; y++) {
		for (let x = rect.x; x < rect.x + rect.w; x++) visit(y * w + x)
	}
}

// Only store the difference from the selected preset. Restoring a cell removes its override.
export function editTerrain(plan: Board, tool: TerrainTool, rect: Rect): string | TerrainEdits {
	const { preset, terrain, tiles } = plan
	if (!preset || !terrainTools(plan).includes(tool))
		return '当前地图不能进行这项改造。'
	if (!landOpen(preset, plan.open, rect))
		return '请先开放所选地块。'
	const { w } = preset
	const occupied = new Set<number>()
	for (const tile of tiles) eachCell(tile, w, i => occupied.add(i))
	const edits = { ...terrain }
	if (!preset.heights) {
		const label = preset.layer === 'camp' ? '河流' : SEA
		let changed = false
		for (const cell of preset.marks ?? []) {
			if (cell.label !== label || !covers(rect, cell.x, cell.y))
				continue
			const i = cell.y * w + cell.x
			if ((tool === 'restore') !== (edits[i] === 0))
				continue
			if (occupied.has(i))
				return '水面上有设施，请先移开。'
			if (tool === 'restore')
				delete edits[i]
			else edits[i] = 0
			changed = true
		}
		return changed ? edits : '选区内没有可改造的水面。'
	}
	const base = townCells(preset)
	const cells = base.map((value, i) => terrain?.[i] ?? value)
	const index = rect.y * w + rect.x
	if (tool === 'raise' || tool === 'lower') {
		if (rect.w !== 1 || rect.h !== 1)
			return '请每次选择一格调整高度。'
		if (occupied.has(index))
			return '请先移开该格的设施。'
		const next = editHeight(cells, w, index, tool === 'raise', occupied, preset.id)
		if (!next)
			return '无法升高：周围九格须为空地，邻格不能更低，最高三层。'
		if (next[index] === cells[index])
			return '已经是最低地面。'
		return Object.fromEntries(next.flatMap((code, i) => code === base[i] ? [] : [[i, code]]))
	}
	if (tool === 'road' && rect.w > 1 && rect.h > 1)
		return '请沿横向或纵向铺路。'
	const indices: number[] = []
	eachCell(rect, w, i => indices.push(i))
	for (const i of indices) {
		if (occupied.has(i))
			return '请先移开选区内的设施。'
		const value = cells[i]!
		const height = value % 100
		if (tool === 'road' && (value >= 200 || height % 20 > 4))
			return '道路只能铺在平地或直坡上。'
		if (tool === 'water' && (value >= 100 || height % 20))
			return '只能在空白平地上挖水。'
		const code = height + (tool === 'road' ? 100 : tool === 'water' ? 200 : 0)
		if (code === base[i])
			delete edits[i]
		else edits[i] = code
	}
	return edits
}

const floorNames: Record<number, string> = {
	1: '室内地板',
	6: '豪华地板',
	14: '甲板',
	16: '玄关地板',
	17: '舞台地板',
	18: '地板',
	64: '海军地板',
	65: '磁鼓岛地板',
	66: '阿拉巴斯坦地板',
	67: '空岛地板',
	68: '恐怖三桅帆船地板',
	69: '鱼人岛地板',
	70: '香波地群岛地板',
	71: '和之国地板',
	72: '蛋头岛地板',
	73: '蛋糕岛地板',
}

// Derive the floor from the original deck on each edit, so moving a piece restores what was under it.
export function restaurantFloor(preset: Preset, tiles: Board['tiles'], rules: NonNullable<Game['layoutRules']>) {
	const indoor = new Set(preset.marks?.filter(mark => mark.label === '室内地板').map(mark => mark.y * preset.w + mark.x))
	const floors = new Map<number, string>()
	for (const tile of tiles) {
		const rule = rules.floorChange?.[tile.key]
		eachCell(tile, preset.w, (i) => {
			const before = indoor.has(i) ? 1 : 14
			const apply = rule && (!rule.deckOnly || before === 14)
			const after = apply ? rule.id : before
			floors.set(i, `${floorNames[after]}${apply && rule.locked ? '（锁定）' : ''}`)
		})
	}
	return floors
}

export function visibleTerrain({ obstacles, preset, terrain }: Board, floors?: Map<number, string>) {
	if (!preset)
		return undefined
	const { marks, obstacle, w } = preset
	if (!obstacle && !terrain && !floors)
		return preset
	const cells = new Map<number, string>()
	for (const mark of marks ?? []) {
		if (mark.label === obstacle?.label && !obstacles && !obstacle.locked)
			continue
		const i = mark.y * w + mark.x
		if (mark.label === '室内地板' && cells.has(i))
			continue
		cells.set(i, mark.label)
	}
	for (const [key, value] of Object.entries(terrain ?? {})) {
		const i = Number(key)
		const height = value % 100
		const ground = value >= 200 ? '水域' : value >= 100 ? '道路' : ''
		const relief = height % 20 ? '坡地' : height ? `高地${height / 20}层` : ''
		if (ground || relief)
			cells.set(i, [ground, relief].filter(Boolean).join('·'))
		else cells.delete(i)
	}
	for (const [i, label] of floors ?? []) cells.set(i, label)
	return { ...preset, marks: [...cells].map(([i, label]) => ({ label, x: i % w, y: Math.floor(i / w) })) }
}
