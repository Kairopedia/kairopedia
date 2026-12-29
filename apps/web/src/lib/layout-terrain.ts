import type { Game } from '@kairopedia/schema'
import type { Preset, Rect, TerrainEdits } from '@kairopedia/schema/grid'

import type { Board, PlannerPlan } from '@/lib/layout-plan'

import { caveMap, caveTools, covers, developed, editHeight, edoRoad, isMall, isResort, landOpen, overlaps, parkGround, paved, resortMap, SEA, structureError, sushiWalls } from '@kairopedia/schema/grid'

import { blocksLowerFloor, caveAccessError } from '@/lib/layout-plan'

const toolLabels = {
	clear: '拆路 / 填水',
	develop: '圈地开拓',
	drain: '局部清河',
	equipped: '带装备开拓',
	grass: '恢复地面',
	lower: '降低',
	pave: '铺设通道',
	raise: '升高',
	reclaim: '填海',
	restore: '恢复水面',
	road: '铺路',
	unpave: '拆除通道',
	water: '挖水',
}
export type TerrainTool = `cave:${string}` | keyof typeof toolLabels

export function toolName(tool: TerrainTool) {
	return tool.startsWith('cave:') ? tool.slice(5) : toolLabels[tool as keyof typeof toolLabels]
}

export function terrainTools({ obstacles, preset }: Board): TerrainTool[] {
	if (preset?.layer === 'park')
		return preset.id === 'park-grow' ? ['develop', 'equipped', 'road', 'grass'] : ['road', 'grass']
	if (isMall(preset))
		return ['pave', 'unpave']
	if (preset?.id.startsWith('cave-'))
		return ['cave:清障', ...Object.keys(caveTools).filter(label => label !== '清障' && !label.includes('挑空')).map(label => `cave:${label}` as const), 'cave:挑空', 'cave:复原']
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
	if (preset.layer === 'park')
		return parkGround(preset, terrain, rect, tool, tiles)
	const occupied = new Set<number>()
	for (const tile of tiles) {
		if (tool !== 'clear' || !edoRoad(preset, tile.key))
			eachCell(tile, w, i => occupied.add(i))
	}
	const edits = { ...terrain }
	if (isMall(preset) || tool.startsWith('cave:')) {
		const cells: number[] = []
		eachCell(rect, w, i => cells.push(i))
		for (const i of cells) {
			if (occupied.has(i))
				return '请先移开选区内的设施。'
			if (isMall(preset)) {
				if (preset.marks?.some(c => c.y * w + c.x === i))
					continue
				if (paved(preset, i) === (tool === 'pave'))
					delete edits[i]
				else edits[i] = Number(tool === 'pave')
			}
			else if (tool === 'cave:复原') {
				delete edits[i]
			}
			else {
				edits[i] = tool === 'cave:挑空' ? 98 : caveTools[tool.slice(5)]!
			}
		}
		return edits
	}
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

/** The part of a ground label worth reading: 「水域·高地1层」 is water, whatever its height. */
export function readableGround(label: string) {
	const [ground = ''] = label.split('·')
	return ground.trim().replace(/（.*）$/, '').replace('阳台底', '阳台')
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

export function terrainChange(plan: PlannerPlan, tool: TerrainTool, rect: Rect, presets: Preset[]): PlannerPlan | string {
	const edits = editTerrain(plan, tool, rect)
	if (typeof edits === 'string')
		return edits
	const next = { ...plan, terrain: Object.keys(edits).length ? edits : undefined }
	if (tool === 'clear')
		next.tiles = plan.tiles.filter(tile => !edoRoad(plan.preset, tile.key) || !overlaps(tile, rect))
	if (!tool.startsWith('cave:'))
		return next
	const below = presets.find(p => p.origin?.y === plan.preset!.origin!.y + 1)
	const saved = below && plan.layers?.find(layer => layer.preset?.id === below.id)
	const lower = { ...saved?.terrain }
	const under = { ...plan.underOpening }
	const lowerUnder = { ...saved?.underOpening }
	let changed = false
	for (let x = rect.x; x < rect.x + rect.w; x++) {
		const before = plan.terrain?.[x]
		if (tool === 'cave:挑空') {
			const error = structureError(plan, presets, { h: 1, key: 'atrium', w: 1, x, y: 0 })
			if (error || !below)
				return error ?? '没有下一层。'
			if (before === 99)
				edits[x] = 100
			// This end may become a middle link later. Keep special ground through either removal order.
			else if (before !== undefined && before !== caveTools.干地)
				under[x] = before
			if (lower[x] !== 98)
				lowerUnder[x] = lower[x] ?? null
			lower[x] = lower[x] === 98 ? 100 : 99
			changed = true
			continue
		}
		if (before === 99 || (before === 100 && tool !== 'cave:复原'))
			return '请先在上一层恢复挑空。'
		if (before !== 98 && before !== 100)
			continue
		// In a chain, keep the displaced ground until the last link is removed.
		if (before === 100) {
			edits[x] = 99
		}
		else {
			const original = under[x]
			if (tool === 'cave:复原' && original != null)
				edits[x] = original
			delete under[x]
		}
		if (lower[x] === 100) {
			lower[x] = 98
		}
		else {
			// Older links did not record the ground and restored dry land.
			if (lowerUnder[x] === null)
				delete lower[x]
			else lower[x] = lowerUnder[x] ?? 6
			delete lowerUnder[x]
		}
		changed = true
	}
	if (changed && below) {
		next.terrain = Object.keys(edits).length ? edits : undefined
		next.underOpening = Object.keys(under).length ? under : undefined
		const layers = plan.layers?.filter(layer => layer !== saved) ?? []
		const previous = saved ?? { grid: { h: 1, w: below.w }, preset: below, tiles: [], zones: [] }
		const updated = {
			...previous,
			terrain: Object.keys(lower).length ? lower : undefined,
			underOpening: Object.keys(lowerUnder).length ? lowerUnder : undefined,
		}
		// The other half of the opening can also cut off stairs one floor further down.
		if (blocksLowerFloor({ ...updated, layers }, presets, { ...previous, layers }))
			return '这里会阻断下层设施的通路。'
		next.layers = [...layers, updated]
	}
	return caveAccessError(next, presets, plan) ?? next
}

export function visibleTerrain({ obstacles, open, preset, terrain, tiles, zones }: Board, floors?: Map<number, string>) {
	if (!preset)
		return undefined
	const { marks, obstacle, w } = preset
	if (preset.id === 'restaurant')
		return { ...preset, blocked: sushiWalls(open ?? []) }
	// A planet's unexplored blocks hide what lies under them.
	if (preset.id === 'planet') {
		const closed = preset.areas!.filter(area => !open?.includes(area.id)).flatMap(area => area.rects)
		return { ...preset, marks: marks?.filter(cell => !closed.some(box => covers(box, cell.x, cell.y))) }
	}
	if (preset.layer === 'park' || preset.id.startsWith('planet-')) {
		const points = (marks ?? []).filter(c => terrain?.[c.y * w + c.x] === undefined)
		if (preset.id === 'park-grow') {
			for (let i = 0; i < w * preset.h; i++) {
				if (!developed(preset, i, terrain))
					points.push({ label: i % w < 10 || i % w >= 74 || i < 25 * w ? '开拓需装备' : '未开拓', x: i % w, y: Math.floor(i / w) })
			}
		}
		for (const [index, code] of Object.entries(terrain ?? {})) {
			if (code === 1)
				continue
			const label = code === 329 ? '通道' : code === 48 ? '海面' : code === 192 ? '雪湖' : '已铺地面'
			points.push({ label, x: Number(index) % w, y: Math.floor(Number(index) / w) })
		}
		return { ...preset, marks: points }
	}
	if (preset.id.startsWith('cave-'))
		return caveMap(preset, terrain, tiles)
	if (isResort(preset))
		return resortMap(preset, tiles)
	if (preset.terrainOnly?.室内 && zones.some(zone => zone.floorKey === 'facility:chip-38')) {
		return { ...preset, marks: marks?.map(mark => mark.label === '阳台底' && zones.some(zone => zone.floorKey === 'facility:chip-38' && covers(zone, mark.x, mark.y)) ? { ...mark, label: '阳台' } : mark) }
	}
	if (isMall(preset)) {
		const paths = [...marks ?? []]
		for (let i = 0; i < w * preset.h; i++) {
			if (!paved(preset, i, terrain))
				paths.push({ label: '未铺路', x: i % w, y: Math.floor(i / w) })
		}
		return { ...preset, marks: paths }
	}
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
