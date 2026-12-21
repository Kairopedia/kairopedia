import type { AccentColor, ComboRating, Game } from '@kairopedia/schema'
import type { Preset, Rect } from '@kairopedia/schema/grid'
import type { BadgeProps } from '@kairopedia/ui'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'

import type { PlannerPlan } from '@/lib/layout-plan'
import type { TerrainTool } from '@/lib/layout-terrain'

import { alignedLift, astroAutomatic, canRotate, covers, extendPark, frontierGround, hasCrossing, isMall, isStation, losesSupport, MAX_SIDE, overlaps, parkConflict, parkKind, parkTemplate, plotCells, reserved, stationMap, structureError } from '@kairopedia/schema/grid'
import { ACCENT_STYLE, Badge, Button, Card, CardContent, cn, Dialog, DialogBody, DialogFooter, DialogHeader, DialogPopup, DialogTitle, Input } from '@kairopedia/ui'
import { memo, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

import { StationControls } from '@/components/station-controls'
import { blocksLowerFloor, changeBoard, counts, decodePlan, encodePlan, fits, isProtected, moveRestriction } from '@/lib/layout-plan'
import { unpackPreset } from '@/lib/layout-presets'
import { restaurantFloor, terrainChange, terrainTools, toolLabels, visibleTerrain } from '@/lib/layout-terrain'

/** One placeable catalog entry. `key` is `type:id`. */
export interface PlannerPiece {
	category?: string
	h: number
	href?: string
	key: string
	label: string
	price?: number
	size: string
	w: number
}

/** A combo whose members can all be placed. */
export interface PlannerCombo {
	bonus?: string
	keys: string[]
	name: string
	rating: ComboRating
}

type Tile = PlannerPlan['tiles'][number]

export interface PlannerSeed {
	credit: { author: string, note?: string, url?: string }
	demo: boolean
	plan: PlannerPlan
	title: string
}

interface Props {
	accent: AccentColor
	anchor?: Game['layoutAnchor']
	combos: PlannerCombo[]
	/** Pieces that can cover a zone's floor, such as tatami or tiles. */
	floorKeys: string[]
	game: string
	markerType?: Game['layoutMarkerType']
	pieces: PlannerPiece[]
	presets?: Parameters<typeof unpackPreset>[0][]
	ratingLabels: Record<ComboRating, string>
	rules?: Game['layoutRules']
	seed?: PlannerSeed
	start?: PlannerSeed
}

type Mode = { direction?: number, key: string, kind: 'place', rotated: boolean } | { kind: 'extend' | 'floor' | 'select' | 'zone' } | { kind: 'terrain', tool: TerrainTool }
const arrows = ['↑', '→', '↓', '←']
type Selection = null | { index: number, kind: 'tile' | 'zone' }

const RATING_BADGE: Record<ComboRating, NonNullable<BadgeProps['variant']>> = {
	bad: 'rose',
	creative: 'violet',
	good: 'emerald',
	great: 'amber',
	normal: 'sky',
	poor: 'rose',
}

const MIN_SIDE = 1

function categoryHue(category = ''): number {
	let hash = 0
	for (const char of category) {
		hash = (hash * 31 + char.codePointAt(0)!) % 360
	}
	return hash
}

function place({ h, w, x, y }: Rect): CSSProperties {
	return { gridColumn: `${x + 1} / span ${w}`, gridRow: `${y + 1} / span ${h}` }
}

/** A combo counts when every piece it names sits in one zone. Without zones the grid is one area. */
function findCombos(plan: PlannerPlan, combos: PlannerCombo[]) {
	const areaOf = (tile: Tile) => plan.zones.length === 0 ? 0 : plan.zones.findIndex(zone => covers(zone, tile.x, tile.y))
	const byArea = Map.groupBy(plan.tiles.map((tile, index) => ({ area: areaOf(tile), index, key: tile.key })), item => item.area)
	const found: { combo: PlannerCombo, members: number[], zone: number }[] = []
	for (const [area, items] of byArea) {
		if (area < 0) {
			continue
		}
		for (const combo of combos) {
			const members: number[] = []
			for (const key of combo.keys) {
				const match = items.find(item => item.key === key && !members.includes(item.index))
				if (!match) {
					break
				}
				members.push(match.index)
			}
			if (members.length === combo.keys.length) {
				found.push({ combo, members, zone: area })
			}
		}
	}
	return found
}

function AreaControls({ open, preset, update }: { open: string[], preset: Preset, update: (open: string[]) => void }) {
	const areas = preset.areas ?? []
	return (
		<details className="rounded-md border border-kairo-border-hairline bg-kairo-surface px-3 py-2 text-sm text-kairo-ink">
			<summary className="cursor-pointer">{`扩建地块 · 已开放 ${open.length}/${areas.length}（浅灰色为未开放）`}</summary>
			<div className="my-2 flex gap-2">
				<Button onClick={() => update(areas.map(area => area.id))} size="sm" variant="outline">全部开放</Button>
				<Button onClick={() => update([])} size="sm" variant="outline">恢复初始范围</Button>
			</div>
			<div className="flex max-h-48 flex-wrap gap-x-4 gap-y-2 overflow-y-auto">
				{areas.map((area) => {
					const checked = open.includes(area.id)
					const automatic = preset.id === 'planet' && astroAutomatic.has(area.id)
					const locked = automatic || (!!area.requires?.length && !area.requires.some(id => open.includes(id)))
					return (
						<label
							className="
								flex items-center gap-1 text-xs
								has-disabled:opacity-60
							"
							key={area.id}
						>
							<input checked={checked} disabled={locked} onChange={() => update(checked ? open.filter(id => id !== area.id) : [...open, area.id])} type="checkbox" />
							{area.label}
							{automatic ? '（连通后自动开放）' : locked && `（需先开${areas.filter(item => area.requires?.includes(item.id)).map(item => item.label).join('或')}）`}
						</label>
					)
				})}
			</div>
		</details>
	)
}

const terrainColors = ['bg-kairo-sky/25', 'bg-kairo-amber/25', 'bg-kairo-emerald/25', 'bg-kairo-violet/25', 'bg-kairo-rose/25']
const townColors: Record<string, string> = {
	坡地: 'bg-kairo-emerald/25',
	水域: 'bg-kairo-sky/25',
	道路: 'bg-kairo-amber/25',
	高地1层: 'bg-kairo-violet/25',
	高地2层: 'bg-kairo-violet/50',
	高地3层: 'bg-kairo-violet/75',
}

const Terrain = memo(({ colors, open, preset }: { colors: Map<string, string> } & Pick<PlannerPlan, 'open' | 'preset'>) => {
	return (
		<>
			{preset?.marks?.filter(cell => preset.id !== 'planet' || !preset.areas?.some(area => !open?.includes(area.id) && area.rects.some(box => covers(box, cell.x, cell.y)))).map(cell => (
				<div className={cn('grid place-items-center overflow-hidden text-center text-[10px]/tight text-kairo-ink-muted', colors.get(cell.label) ?? 'bg-kairo-ink/5')} key={`mark-${cell.x}-${cell.y}`} style={place({ ...cell, h: 1, w: 1 })} title={cell.label}>{!colors.has(cell.label) && cell.label}</div>
			))}
			{preset?.areas?.filter(area => !open?.includes(area.id)).flatMap(area => area.rects.map(box => (
				<div className="grid place-items-center overflow-hidden bg-kairo-ink/15 text-xs text-kairo-ink-muted" key={`${area.id}-${box.x}-${box.y}`} style={place(box)} title={area.label}>{area.rects.length === 1 && area.label}</div>
			)))}
			{preset?.blocked.map(cell => (
				<div className="z-10 grid place-items-center overflow-hidden bg-kairo-ink-muted text-center text-xs/tight text-kairo-paper" key={`${cell.x}-${cell.y}`} style={place({ ...cell, h: 1, w: 1 })} title={cell.label}>
					{preset.id.startsWith('cave-') ? cell.label.split(' · ')[0] : cell.label.length <= 4 && (preset.blocked.length < 50 || cell.label.length === 1) && cell.label}
				</div>
			))}
		</>
	)
})

function subscribeToLink(restore: () => void) {
	window.addEventListener('hashchange', restore)
	return () => window.removeEventListener('hashchange', restore)
}

// Only navigation resets the editor. Editing uses replaceState, which doesn't fire hashchange.
export function LayoutPlanner(props: Props) {
	const link = useSyncExternalStore(subscribeToLink, () => new URLSearchParams(location.hash.slice(1)).get('plan'), () => null)
	return <Editor key={link} {...props} link={link} />
}

function Editor({ accent, anchor, combos, floorKeys, game, link, markerType, pieces: catalog, presets: packed, ratingLabels, rules, seed, start }: Props & { link: null | string }) {
	const presets = useMemo(() => packed?.map(unpackPreset) ?? [], [packed])
	const markerMode = !!markerType
	const rotation = !markerMode && canRotate(game)
	const accentStyle = ACCENT_STYLE[accent]
	const first = presets[0]
	const emptyPlan: PlannerPlan = { grid: { h: first?.h ?? 12, w: first?.w ?? 16 }, obstacles: !!first?.obstacle && !start, preset: first, tiles: [], zones: [] }
	const [linked] = useState(() => link === null ? undefined : decodePlan(link, presets, anchor))
	const [plan, setPlan] = useState<PlannerPlan>(linked ?? (first ? emptyPlan : seed?.plan ?? emptyPlan))
	const park = plan.preset?.layer === 'park'
	const frontier = plan.preset?.id.startsWith('planet-')
	const store = plan.preset?.layer?.startsWith('store-') ?? false
	const shelf = markerType === 'product' && !store
	const unit = shelf ? '件商品' : store ? '个货柜' : markerMode ? '个标记' : '件设施'
	const pieces = useMemo<PlannerPiece[]>(() => store
		? presets.filter(item => !item.layer).map(item => ({
				h: 1,
				key: `shelf:${item.id}`,
				label: item.label,
				size: '1×1',
				w: 1,
			}))
		: catalog, [catalog, presets, store])
	const pieceMap = useMemo(() => new Map(pieces.map(piece => [piece.key, piece])), [pieces])
	const conflicts = useMemo(() => new Set(plan.tiles.filter((tile, index) => {
		const piece = pieceMap.get(tile.key)
		const allowed = rotation && canRotate(game, tile.key, rules)
		return !piece || !fits(plan, tile, index, presets) || (tile.turned && (!allowed || !rules?.rotate || tile.w !== tile.h))
			|| !(tile.plot || (tile.w === piece.w && tile.h === piece.h) || (allowed && tile.w === piece.h && tile.h === piece.w))
	})), [game, pieceMap, plan, presets, rotation, rules])
	const station = isStation(plan.preset)
	const cave = plan.preset?.id.startsWith('cave-')
	const linkedCave = cave && Object.values(plan.terrain ?? {}).some(code => [98, 99, 100].includes(code))
	const clearance = useMemo(() => reserved(plan, presets), [plan, presets])
	const [compact, setCompact] = useState(false)
	const obstacle = plan.preset?.obstacle
	const [mode, setMode] = useState<Mode>({ kind: 'select' })
	const tools = terrainTools(plan)
	const floors = useMemo(() => plan.preset && rules?.floorChange ? restaurantFloor(plan.preset, plan.tiles, rules) : undefined, [plan.preset, plan.tiles, rules])
	const showFloor = mode.kind === 'floor'
	const terrain = useMemo(() => visibleTerrain(plan, showFloor ? floors : undefined), [plan, showFloor, floors])
	const colors = useMemo(() => {
		const marks = terrain?.marks ?? []
		const legend = new Map<string, string>()
		for (const [label, group] of Map.groupBy(marks, mark => mark.label)) {
			const color = terrain?.heights ? townColors[label.split('·')[0]!] : terrainColors[legend.size]
			if (color && (terrain?.heights || showFloor || group.length >= 8)) {
				legend.set(label, color)
			}
		}
		return legend
	}, [terrain, showFloor])
	const cellRem = compact ? 1 : markerMode ? 3.5 : plan.grid.w <= 14 ? 3 : 2.25
	const [pending, setPending] = useState<null | PlannerPlan>(null)
	const [selection, setSelection] = useState<Selection>(null)
	const [hover, setHover] = useState<null | { x: number, y: number }>(null)
	const [drag, setDrag] = useState<null | { dx: number, dy: number, index: number, moved: boolean }>(null)
	const [zoneStart, setZoneStart] = useState<null | { x: number, y: number }>(null)
	const [query, setQuery] = useState('')
	const [category, setCategory] = useState('')
	const [notice, setNotice] = useState(linked === null ? '无法读取分享链接，当前显示默认布局。' : '')
	const gridRef = useRef<HTMLDivElement>(null)

	useLayoutEffect(() => {
		const viewport = gridRef.current?.parentElement
		if (!viewport) {
			return
		}
		if (plan.preset?.id === 'pyramid') {
			viewport.scrollTop = viewport.scrollHeight
			return
		}
		if (plan.preset?.id === 'park-grow') {
			viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2
			viewport.scrollTop = viewport.scrollHeight * 54 / 74 - viewport.clientHeight / 4
			return
		}
		if (anchor === 'bottom-right') {
			viewport.scrollLeft = viewport.scrollWidth
			viewport.scrollTop = viewport.scrollHeight
			return
		}
		// Center the initially open land rather than a corner full of locked blocks.
		const preset = plan.preset
		const hidden = new Set(preset?.blocked.map(cell => cell.y * preset.w + cell.x))
		for (const area of preset?.areas ?? []) {
			for (const box of area.rects) {
				for (let y = box.y; y < box.y + box.h; y++) {
					for (let x = box.x; x < box.x + box.w; x++) {
						hidden.add(y * plan.grid.w + x)
					}
				}
			}
		}
		const { h, w } = plan.grid
		let x = 0
		let y = 0
		let count = 0
		for (let i = 0; i < w * h; i++) {
			if (!hidden.has(i)) {
				x += i % w + 0.5
				y += Math.floor(i / w) + 0.5
				count++
			}
		}
		viewport.scrollLeft = count && hidden.size ? viewport.scrollWidth * x / count / w - viewport.clientWidth / 2 : 0
		viewport.scrollTop = count && hidden.size ? viewport.scrollHeight * y / count / h - viewport.clientHeight / 2 : 0
	}, [anchor, plan.grid, plan.preset, compact])

	const updatePlan = (next: PlannerPlan) => {
		setPlan(next)
		window.history.replaceState(null, '', `#plan=${encodePlan(next, anchor)}`)
	}

	const categories = useMemo(() => [...new Set(pieces.flatMap(piece => piece.category ?? []))], [pieces])
	const shown = useMemo(() => {
		const needle = query.trim().toLowerCase()
		return pieces.filter(piece => (!category || piece.category === category) && (!needle || piece.label.toLowerCase().includes(needle)))
	}, [category, pieces, query])

	const active = useMemo(() => findCombos(plan, combos), [combos, plan])
	const total = plan.tiles.reduce((sum, tile) => sum + (pieceMap.get(tile.key)?.price ?? 0), 0)

	const placing = mode.kind === 'place' ? pieceMap.get(mode.key) : undefined
	const selectedTile = selection?.kind === 'tile' ? plan.tiles[selection.index] : undefined
	const target = mode.kind === 'place' ? placing : selectedTile
	const directional = station && target && ['facility:facility-c13', 'facility:facility-c305', 'facility:facility-c124'].includes(target.key)
	const direction = directional ? (mode.kind === 'place' ? mode.direction : selectedTile?.direction) ?? 0 : undefined
	const rotatable = rotation && target && canRotate(game, target.key, rules) && (directional || target.w !== target.h || !!rules?.rotate)
	const protectedTile = selectedTile && !conflicts.has(selectedTile) && isProtected(plan, selectedTile.key, rules)
	const template = park && placing ? parkTemplate(placing.key) : undefined
	const ground = frontier && placing ? frontierGround(placing.key) : undefined
	const placingSize = placing && mode.kind === 'place'
		? template ?? (mode.rotated ? { h: placing.w, w: placing.h } : { h: placing.h, w: placing.w })
		: undefined
	const at = (cell: { x: number, y: number }) => cell.y * plan.grid.w + cell.x
	const extension = (from: number, to: number) => {
		const index = plan.tiles.findIndex(t => t.plot && plotCells(t, plan.grid.w, t.plot.body).includes(from))
		if (index < 0 || parkKind(plan.tiles[index]!.key) === 'fixed')
			return '请从可扩建的轨道或区域内开始拖选。'
		const ride = extendPark(plan.preset!, plan.terrain, plan.tiles, index, from, to)
		return typeof ride === 'string' ? ride : { ...plan, tiles: plan.tiles.with(index, ride) }
	}

	const cellAt = (event: PointerEvent) => {
		const rect = gridRef.current?.getBoundingClientRect()
		if (!rect) {
			return null
		}
		const x = Math.floor((event.clientX - rect.left) / (rect.width / plan.grid.w))
		const y = Math.floor((event.clientY - rect.top) / (rect.height / plan.grid.h))
		return x >= 0 && y >= 0 && x < plan.grid.w && y < plan.grid.h ? { x, y } : null
	}

	const say = (text: string) => setNotice(text)
	const resetTerrain = (obstacles = plan.obstacles) => {
		const next = { ...plan, obstacles, terrain: undefined }
		if (blocksLowerFloor(next, presets, plan) || plan.tiles.some((tile, i) => !conflicts.has(tile) && !fits(next, tile, i, presets))) {
			say('恢复后会与设施冲突，请先移开设施。')
			return
		}
		setMode({ kind: 'select' })
		say('')
		updatePlan(next)
	}

	const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
		const cell = cellAt(event)
		if (!cell || showFloor) {
			return
		}
		event.currentTarget.setPointerCapture(event.pointerId)
		if (mode.kind === 'place' && placingSize) {
			if (ground !== undefined) {
				if (fits(plan, { ...cell, h: 1, key: mode.key, w: 1 }, undefined, presets)) {
					updatePlan({ ...plan, terrain: { ...plan.terrain, [at(cell)]: ground } })
					say('')
				}
				else {
					say('请先开放区域并移开该格设施。')
				}
				return
			}
			const rect = alignedLift(plan, { ...placingSize, ...cell, direction, key: mode.key, ...(mode.rotated && placingSize.w === placingSize.h && { turned: true }) })
			if (fits(plan, rect, undefined, presets)) {
				updatePlan({ ...plan, tiles: [...plan.tiles, rect] })
				say('')
			}
			else {
				const reason = park ? parkConflict(plan.preset!, plan.terrain, plan.tiles, rect) : structureError(plan, presets, rect)
				say(reason ?? (isMall(plan.preset) ? '请先铺通所有占用楼层，避开入口及已有设施。' : '放不下：请检查地形、障碍、边界和其他设施。'))
			}
			return
		}
		if (mode.kind === 'zone' || mode.kind === 'terrain' || mode.kind === 'extend') {
			setZoneStart(cell)
			setHover(cell)
			return
		}
		const tileIndex = plan.tiles.findLastIndex(tile => tile.plot ? plotCells(tile, plan.grid.w).includes(at(cell)) : covers(tile, cell.x, cell.y))
		if (tileIndex >= 0) {
			const tile = plan.tiles[tileIndex]!
			setSelection({ index: tileIndex, kind: 'tile' })
			const restriction = moveRestriction(plan, tile.key)
			if (restriction && !conflicts.has(tile)) {
				say(restriction)
				return
			}
			say('')
			setDrag({ dx: cell.x - tile.x, dy: cell.y - tile.y, index: tileIndex, moved: false })
			return
		}
		const zoneIndex = plan.zones.findIndex(zone => covers(zone, cell.x, cell.y))
		setSelection(zoneIndex >= 0 ? { index: zoneIndex, kind: 'zone' } : null)
	}

	const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
		const cell = cellAt(event)
		setHover(cell)
		if (drag && cell) {
			const tile = plan.tiles[drag.index]
			if (tile && (cell.x - drag.dx !== tile.x || cell.y - drag.dy !== tile.y) && !drag.moved) {
				setDrag({ ...drag, moved: true })
			}
		}
	}

	const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
		const cell = cellAt(event)
		if (drag) {
			const tile = plan.tiles[drag.index]
			if (tile && cell && drag.moved) {
				const rect = { ...tile, x: cell.x - drag.dx, y: cell.y - drag.dy }
				if (fits(plan, rect, drag.index, presets)) {
					updatePlan({ ...plan, tiles: plan.tiles.map((item, index) => index === drag.index ? { ...item, ...rect } : item) })
				}
				else {
					const reason = park ? parkConflict(plan.preset!, plan.terrain, plan.tiles, rect, drag.index) : structureError(plan, presets, rect, drag.index)
					say(reason ?? '放不下：请检查地形、障碍、边界和其他设施。')
				}
			}
			setDrag(null)
		}
		if (zoneStart && cell) {
			const rect = {
				h: Math.abs(cell.y - zoneStart.y) + 1,
				w: Math.abs(cell.x - zoneStart.x) + 1,
				x: Math.min(cell.x, zoneStart.x),
				y: Math.min(cell.y, zoneStart.y),
			}
			if (mode.kind === 'terrain' || mode.kind === 'extend') {
				const edits = mode.kind === 'terrain' ? terrainChange(plan, mode.tool, rect, presets) : extension(at(zoneStart), at(cell))
				if (typeof edits === 'string') {
					say(edits)
				}
				else {
					updatePlan(edits)
					say('')
				}
			}
			else if (plan.zones.some(zone => overlaps(zone, rect))) {
				say('区域不能互相重叠。')
			}
			else {
				const zones = [...plan.zones, { ...rect, label: `区域 ${plan.zones.length + 1}` }]
				updatePlan({ ...plan, zones })
				setSelection({ index: zones.length - 1, kind: 'zone' })
				setMode({ kind: 'select' })
			}
		}
		setZoneStart(null)
	}

	const removeSelected = () => {
		if (protectedTile) {
			say(frontier ? '这项设施不能直接拆除。' : moveRestriction(plan, selectedTile.key) ?? '这是最后一件，不能拆除。可以移动或先放置另一件。')
			return
		}
		if (selection?.kind === 'tile') {
			if (park && hasCrossing(plan.tiles, selection.index, plan.grid.w)) {
				say('请先移开轨道上的桥或看台。')
				return
			}
			if (losesSupport(plan, selection.index)) {
				say('拆除后上方会失去支撑，请先移开上方建筑。')
				return
			}
			updatePlan({ ...plan, tiles: plan.tiles.filter((_, index) => index !== selection.index) })
		}
		if (selection?.kind === 'zone') {
			updatePlan({ ...plan, zones: plan.zones.filter((_, index) => index !== selection.index) })
		}
		setSelection(null)
	}

	const rotate = () => {
		if (!rotatable) {
			return
		}
		if (mode.kind === 'place') {
			setMode(direction === undefined ? { ...mode, rotated: !mode.rotated } : { ...mode, direction: (direction + 1) % 4 })
			return
		}
		const tile = selection?.kind === 'tile' ? plan.tiles[selection.index] : undefined
		if (!tile || selection?.kind !== 'tile') {
			return
		}
		const rect = direction === undefined ? { ...tile, h: tile.w, turned: tile.w === tile.h && !tile.turned, w: tile.h } : { ...tile, direction: (direction + 1) % 4 }
		if (fits(plan, rect, selection.index, presets)) {
			updatePlan({ ...plan, tiles: plan.tiles.map((item, index) => index === selection.index ? { ...item, ...rect } : item) })
		}
		else {
			say('转不过来：旋转后会超出边界或重叠。')
		}
	}

	const nudge = (dx: number, dy: number) => {
		const tile = selection?.kind === 'tile' ? plan.tiles[selection.index] : undefined
		if (!tile || selection?.kind !== 'tile') {
			return
		}
		const rect = { ...tile, x: tile.x + dx, y: tile.y + dy }
		if (moveRestriction(plan, tile.key) && !conflicts.has(tile))
			return
		if (fits(plan, rect, selection.index, presets)) {
			updatePlan({ ...plan, tiles: plan.tiles.map((item, index) => index === selection.index ? { ...item, ...rect } : item) })
		}
	}

	const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (pending || event.metaKey || event.ctrlKey || event.altKey)
			return
		if (event.target !== gridRef.current) {
			if (event.target instanceof HTMLButtonElement && event.key.toLowerCase() === 'r')
				rotate()
			return
		}
		const moves: Record<string, [number, number]> = { ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1] }
		const move = moves[event.key]
		if (move) {
			event.preventDefault()
			nudge(move[0], move[1])
		}
		else if (event.key === 'Delete' || event.key === 'Backspace') {
			removeSelected()
		}
		else if (!markerMode && (event.key === 'r' || event.key === 'R')) {
			rotate()
		}
		else if (event.key === 'Escape') {
			setZoneStart(null)
			setMode({ kind: 'select' })
			setSelection(null)
		}
	}

	const applyResize = (next: PlannerPlan) => {
		setPending(null)
		say('')
		setSelection(null)
		setMode({ kind: 'select' })
		setQuery('')
		setCategory('')
		setHover(null)
		updatePlan(next)
	}

	const load = (next: PlannerPlan) => {
		if (counts(plan).tiles || counts(plan).zones || counts(plan).terrain || plan.open?.length)
			setPending(next)
		else applyResize(next)
	}

	const resize = (grid: PlannerPlan['grid'], preset?: Preset, open?: string[]) => {
		const next = changeBoard(plan, grid, preset, anchor, open, presets)
		if (blocksLowerFloor(next, presets, plan)) {
			say('请先处理下层设施与本层的冲突。')
			return
		}
		if (counts(next).tiles < counts(plan).tiles || counts(next).zones < counts(plan).zones || counts(next).terrain < counts(plan).terrain) {
			setPending(next)
			return
		}
		applyResize(next)
	}

	const copyLink = async () => {
		try {
			const url = new URL(window.location.href)
			url.hash = `plan=${encodePlan(plan, anchor)}`
			await navigator.clipboard.writeText(url.href)
			say('已复制本布局的链接。')
		}
		catch {
			say('复制失败，可以直接复制地址栏里的链接。')
		}
	}

	const exportJson = () => {
		const ref = (key: string) => {
			const [type, id] = key.split(':')
			return { id, type }
		}
		const file = {
			credit: { author: '（填写作者）', permission: 'own' },
			game,
			grid: plan.grid,
			id: plan.preset?.id ?? 'custom',
			obstacles: plan.obstacles || undefined,
			open: plan.open,
			preset: plan.preset?.id,
			sections: plan.sections,
			terrain: plan.terrain,
			tiles: plan.tiles.map(tile => ({ direction: tile.direction, h: tile.h, plot: tile.plot, ...(store ? { label: pieceMap.get(tile.key)?.label } : { ref: ref(tile.key) }), ...(tile.turned && { turned: true }), w: tile.w, x: tile.x, y: tile.y })),
			title: { 'zh-Hans': '（填写标题）' },
			zones: plan.zones.map((zone, index) => ({
				...(zone.floorKey && { floor: ref(zone.floorKey) }),
				h: zone.h,
				id: `zone-${index + 1}`,
				label: { 'zh-Hans': zone.label },
				w: zone.w,
				x: zone.x,
				y: zone.y,
			})),
		}
		const url = URL.createObjectURL(new Blob([`${JSON.stringify(file, null, '\t')}\n`], { type: 'application/json' }))
		const link = document.createElement('a')
		link.href = url
		link.download = 'layout.json'
		link.click()
		URL.revokeObjectURL(url)
	}

	const selectedPiece = selectedTile && pieceMap.get(selectedTile.key)
	const turned = mode.kind === 'place' ? mode.rotated : selectedTile?.turned || selectedTile?.w !== selectedPiece?.w
	const facing = rotatable ? (turned ? '已旋转 · R 还原' : '默认朝向 · R 旋转') : '此设施方向固定'
	const selectedZone = selection?.kind === 'zone' ? plan.zones[selection.index] : undefined
	const highlighted = new Set(selection?.kind === 'tile'
		? active.filter(item => item.members.includes(selection.index)).flatMap(item => item.members)
		: [])

	const preview: null | Rect = (() => {
		if (mode.kind === 'place' && placingSize && hover) {
			return { ...placingSize, ...hover }
		}
		if (zoneStart && hover) {
			return {
				h: Math.abs(hover.y - zoneStart.y) + 1,
				w: Math.abs(hover.x - zoneStart.x) + 1,
				x: Math.min(hover.x, zoneStart.x),
				y: Math.min(hover.y, zoneStart.y),
			}
		}
		const tile = drag?.moved ? plan.tiles[drag.index] : undefined
		if (drag && tile && hover) {
			return { ...tile, x: hover.x - drag.dx, y: hover.y - drag.dy }
		}
		return null
	})()
	const previewOk = preview && (() => {
		if (mode.kind === 'extend' && zoneStart && hover)
			return typeof extension(at(zoneStart), at(hover)) !== 'string'
		if (mode.kind === 'terrain')
			return typeof terrainChange(plan, mode.tool, preview, presets) !== 'string'
		if (mode.kind === 'zone')
			return !plan.zones.some(zone => overlaps(zone, preview))
		return target && fits(plan, alignedLift(plan, { ...preview, direction, key: target.key }), drag?.index, presets)
	})()
	const allowed = Object.entries(plan.preset?.terrainOnly ?? {}).filter(([, keys]) => target && keys.includes(target.key)).map(([label]) => label)
	const replacement = pending === seed?.plan ? '示例' : pending === start?.plan ? '开局' : null

	return (
		<div className="flex flex-col gap-4 py-4" onKeyDown={onKeyDown}>
			<div>
				<h2 className="font-pixel text-base text-kairo-ink">布局规划器</h2>
				<p className="mt-1 text-sm text-kairo-ink-muted">
					{shelf && '每格是货柜内的一个陈列位，整柜在店内占一格。'}
					{store && '选择货柜摆放在店内，每柜占一格。切换到货柜规格可单独规划商品陈列。'}
					{!markerMode && (rotation ? '选设施放到网格上，R 键旋转。' : '设施按图鉴方向摆放。')}
					拖动可移动，Delete 删除。
					{!park && pieces.some(piece => piece.size === '可变') && '占地可变的设施只标注起点，可用「画区域」预留空间。'}
					{!store && combos.length > 0 && '画出区域后，区域里凑齐的组合会实时列出。'}
				</p>
				{seed && plan === seed.plan && (
					<p className="mt-1 text-xs text-kairo-ink-muted">
						{`起始布局：${seed.title}（${seed.credit.author}）`}
						{seed.demo && '。这是演示用的示例，不是实机通关布局。'}
					</p>
				)}
			</div>

			<div className="flex flex-wrap items-center gap-2">
				<Button onClick={() => setMode({ kind: 'select' })} size="sm" variant={mode.kind === 'select' ? accentStyle.buttonVariant : 'outline'}>选择 / 移动</Button>
				<Button onClick={() => setMode({ kind: 'zone' })} size="sm" variant={mode.kind === 'zone' ? accentStyle.buttonVariant : 'outline'}>画区域</Button>
				{rotation && <Button disabled={!rotatable} onClick={rotate} size="sm" variant="outline">{direction === undefined ? '旋转' : `旋转 ${arrows[direction]}`}</Button>}
				<Button disabled={!selection || !!protectedTile} onClick={removeSelected} size="sm" variant="outline">删除</Button>
				<Button
					onClick={() => {
						setSelection(null)
						const next = { ...plan, terrain: linkedCave ? plan.terrain : undefined, tiles: [], zones: [] }
						updatePlan(blocksLowerFloor(next, presets, plan) ? { ...next, terrain: plan.terrain } : next)
					}}
					size="sm"
					variant="outline"
				>
					清空
				</Button>
				<Button onClick={() => void copyLink()} size="sm" variant="outline">复制链接</Button>
				<Button onClick={exportJson} size="sm" variant="outline">导出本图 JSON</Button>
				{start && <Button onClick={() => load(start.plan)} size="sm" variant="outline">载入开局</Button>}
				{seed && <Button onClick={() => load(seed.plan)} size="sm" variant="outline">载入示例</Button>}
			</div>
			<div className="flex flex-wrap items-center gap-2 text-sm text-kairo-ink-muted">
				{presets.length > 0 && (
					<label className="flex max-w-full items-center gap-2 whitespace-nowrap">
						{markerType === 'product' ? '店面 / 货柜' : '地图预设'}
						<select
							onChange={(event) => {
								const preset = presets.find(item => item.id === event.target.value)
								resize(preset ?? plan.grid, preset)
							}}
							className="min-w-0 rounded-md border border-kairo-border-hairline bg-kairo-paper px-2 py-1 text-kairo-ink"
							value={plan.preset?.id ?? ''}
						>
							{presets.map(item => <option key={item.id} value={item.id}>{`${item.label} · ${item.w}×${item.h}`}</option>)}
							{!store && <option value="">{shelf ? '自定义货柜' : '自定义'}</option>}
						</select>
					</label>
				)}
				<Button onClick={() => setCompact(!compact)} size="sm" variant="outline">{compact ? '正常大小' : '缩小网格'}</Button>
				{obstacle && (
					<Button
						disabled={!!obstacle.locked}
						onClick={() => resetTerrain(!plan.obstacles)}
						size="sm"
						variant="outline"
					>
						{`${plan.obstacles || obstacle.locked ? '清除' : '恢复'}${obstacle.label}`}
					</Button>
				)}
				{plan.preset?.note && <span className="text-xs">{plan.preset.note}</span>}
				{!plan.preset && (
					<form
						onSubmit={(event) => {
							event.preventDefault()
							const form = new FormData(event.currentTarget)
							resize({ h: Number(form.get('h')), w: Number(form.get('w')) })
							event.currentTarget.reset()
						}}
						className="flex items-center gap-2"
						key={`${plan.grid.w}-${plan.grid.h}`}
					>
						<label className="flex items-center gap-1">
							宽
							<Input className="w-16" defaultValue={plan.grid.w} max={MAX_SIDE} min={MIN_SIDE} name="w" type="number" required />
						</label>
						<label className="flex items-center gap-1">
							高
							<Input className="w-16" defaultValue={plan.grid.h} max={MAX_SIDE} min={MIN_SIDE} name="h" type="number" required />
						</label>
						<Button size="sm" type="submit" variant="outline">应用</Button>
					</form>
				)}
			</div>
			{station && plan.preset && (
				<StationControls
					update={(sections) => {
						const next = { ...plan, preset: stationMap(plan.preset!, sections), sections }
						if (blocksLowerFloor(next, presets, plan) || plan.tiles.some((t, i) => !conflicts.has(t) && !fits(next, t, i, presets))) {
							say('此分区调整会占用设施或跨层梯位，请先移开。')
							return
						}
						updatePlan(next)
						say('')
					}}
					preset={plan.preset}
					sections={plan.sections}
				/>
			)}
			{frontier && (
				<div className="flex items-center gap-2 text-xs text-kairo-ink-muted">
					<Button disabled={!plan.terrain} onClick={() => resetTerrain()} size="sm" variant="outline">恢复原地形</Button>
					{protectedTile ? '此设施不可拆除。' : '选择图鉴中的地面改铺底层，再放置建筑。'}
				</div>
			)}
			{tools.length > 0 && (
				<div className="flex flex-wrap items-center gap-2 text-xs text-kairo-ink-muted">
					{park && (
						<Button
							onClick={() => {
								setSelection(null)
								setMode({ kind: 'extend' })
								say('')
							}}
							size="sm"
							variant={mode.kind === 'extend' ? accentStyle.buttonVariant : 'outline'}
						>
							扩建轨道 / 区域
						</Button>
					)}
					{cave
						? (
								<label className="flex items-center gap-2">
									洞窟地形
									<select
										onChange={(event) => {
											setSelection(null)
											setMode(event.target.value ? { kind: 'terrain', tool: event.target.value as TerrainTool } : { kind: 'select' })
											say('')
										}}
										className="rounded-md border border-kairo-border-hairline bg-kairo-paper px-2 py-1 text-sm text-kairo-ink"
										value={mode.kind === 'terrain' ? mode.tool : ''}
									>
										<option value="">选择工具</option>
										{tools.map(tool => <option key={tool} value={tool}>{tool.slice(5)}</option>)}
									</select>
								</label>
							)
						: tools.map(tool => (
								<Button
									onClick={() => {
										setSelection(null)
										setMode({ kind: 'terrain', tool })
										say('')
									}}
									key={tool}
									size="sm"
									variant={mode.kind === 'terrain' && mode.tool === tool ? accentStyle.buttonVariant : 'outline'}
								>
									{toolLabels[tool as keyof typeof toolLabels]}
								</Button>
							))}
					<Button disabled={!plan.terrain || !!linkedCave} onClick={() => resetTerrain()} size="sm" variant="outline">恢复原地形</Button>
					{linkedCave && '请在挑空上层用「复原」解除连接。'}
					{mode.kind === 'extend' && '从原轨道或区域向外拖出矩形，避开黄色出入口。'}
					{template && `含出入口 ${template.w}×${template.h} 格`}
					{mode.kind === 'terrain' && (['raise', 'lower'].includes(mode.tool) ? '点击单格调整高度。' : '点击单格或拖选，Esc 退出。')}
				</div>
			)}
			{floors && (
				<div className="flex items-center gap-2 text-xs text-kairo-ink-muted">
					<Button
						onClick={() => {
							setSelection(null)
							setMode({ kind: showFloor ? 'select' : 'floor' })
						}}
						size="sm"
						variant={showFloor ? accentStyle.buttonVariant : 'outline'}
					>
						{showFloor ? '返回布局' : '查看地板'}
					</Button>
					{showFloor && '已隐藏设施和区域，空白格为甲板。'}
					{selectedTile && floors.get(selectedTile.y * plan.grid.w + selectedTile.x)}
				</div>
			)}
			{allowed.length > 0 && <p className="text-xs text-kairo-ink-muted">{`可覆盖：${allowed.join('、')}`}</p>}
			{rules?.rotate && (
				<p className="text-xs text-kairo-ink-muted">
					{target ? facing : '选中设施查看朝向。↻ 表示正方形设施已旋转。'}
					{protectedTile && ' · 最后一件只可移动，不可拆除'}
				</p>
			)}
			{plan.preset?.areas && <AreaControls open={plan.open ?? []} preset={plan.preset} update={open => resize(plan.grid, plan.preset, open)} />}
			{colors.size > 0 && (
				<div className="flex flex-wrap gap-3 text-xs text-kairo-ink-muted">
					{[...colors].map(([label, color]) => (
						<span className="flex items-center gap-1" key={label}>
							<span className={cn('size-3 rounded-xs', color)} />
							{label}
						</span>
					))}
				</div>
			)}
			{!!plan.layers?.length && <p className="text-xs text-kairo-ink-muted">{`链接还保留了 ${plan.layers.length} 张其他地图或楼层的布局，切回对应预设即可查看。`}</p>}
			{pending && (
				<Dialog onOpenChange={() => setPending(null)} open>
					<DialogPopup>
						<DialogHeader><DialogTitle>{replacement ? `载入${replacement}？` : `切换到 ${pending.grid.w}×${pending.grid.h}？`}</DialogTitle></DialogHeader>
						<DialogBody>
							{replacement ? `载入${replacement}会替换所有地图和楼层的布局。` : `切换后将移除 ${counts(plan).tiles - counts(pending).tiles} 个放置物、${counts(plan).zones - counts(pending).zones} 个区域和 ${counts(plan).terrain - counts(pending).terrain} 格地形改造，原因是越界、地形或占位冲突。`}
						</DialogBody>
						<DialogFooter>
							<Button onClick={() => setPending(null)} variant="outline">取消</Button>
							<Button onClick={() => applyResize(pending)} variant={accentStyle.buttonVariant}>{replacement ? '替换布局' : '移除并切换'}</Button>
						</DialogFooter>
					</DialogPopup>
				</Dialog>
			)}
			{conflicts.size > 0 && <p className="text-sm text-kairo-rose" role="alert">{`已保留 ${conflicts.size} 个与当前地图或图鉴冲突的放置物（红框）。请移动或删除后重新摆放。`}</p>}
			{notice && <p className="text-sm text-kairo-ink-muted" role="status">{notice}</p>}

			<div className="
				flex flex-col gap-4
				lg:flex-row
			"
			>
				<div className="
					flex flex-col gap-2
					lg:w-56 lg:shrink-0
				"
				>
					<Input onChange={event => setQuery(event.target.value)} placeholder={shelf ? '搜索商品' : store ? '搜索货柜' : '搜索设施'} value={query} />
					<select
						aria-label={shelf ? '商品分类' : '设施分类'}
						className="rounded-md border border-kairo-border-hairline bg-kairo-paper px-2 py-1 text-sm text-kairo-ink"
						hidden={!categories.length}
						onChange={event => setCategory(event.target.value)}
						value={category}
					>
						<option value="">全部分类</option>
						{categories.map(item => <option key={item} value={item}>{item}</option>)}
					</select>
					<ul className="
						flex max-h-40 flex-col gap-1 overflow-y-auto
						lg:max-h-96
					"
					>
						{shown.map(piece => (
							<li key={piece.key}>
								<button
									className={cn(
										'flex w-full items-center justify-between gap-2 rounded-md border border-kairo-border-hairline',
										'px-2 py-1 text-left text-sm text-kairo-ink',
										mode.kind === 'place' && mode.key === piece.key && 'bg-kairo-surface',
									)}
									onClick={() => {
										say('')
										setSelection(null)
										setMode({ key: piece.key, kind: 'place', rotated: false })
									}}
									type="button"
								>
									<span className="truncate">{piece.label}</span>
									{!markerMode && <span className="shrink-0 text-xs text-kairo-ink-muted">{piece.size}</span>}
								</button>
							</li>
						))}
					</ul>
				</div>

				<div className="flex min-w-0 flex-1 flex-col gap-4">
					<div className="max-h-[60dvh] overflow-auto">
						<div
							onPointerCancel={() => {
								setHover(null)
								setDrag(null)
								setZoneStart(null)
							}}
							style={{
								backgroundImage: 'linear-gradient(to right, var(--kairo-border-hairline) 1px, transparent 1px), linear-gradient(to bottom, var(--kairo-border-hairline) 1px, transparent 1px)',
								backgroundSize: `calc(${cellRem}rem + 1px) calc(${cellRem}rem + 1px)`,
								gridTemplateColumns: `repeat(${plan.grid.w}, ${cellRem}rem)`,
								gridTemplateRows: `repeat(${plan.grid.h}, ${cellRem}rem)`,
							}}
							aria-label={`布局网格，${plan.grid.w}×${plan.grid.h} 格`}
							className={cn('relative grid w-max gap-px rounded-md bg-kairo-paper p-px select-none', mode.kind !== 'select' && 'touch-none')}
							onPointerDown={onPointerDown}
							onPointerLeave={() => setHover(null)}
							onPointerMove={onPointerMove}
							onPointerUp={onPointerUp}
							ref={gridRef}
							role="application"
							tabIndex={0}
						>
							<Terrain colors={colors} open={plan.open} preset={terrain} />
							{clearance.filter(r => r.x >= 0 && r.y >= 0 && r.x + r.w <= plan.grid.w && r.y + r.h <= plan.grid.h).map(r => <div className="grid place-items-center overflow-hidden border border-dashed border-kairo-amber bg-kairo-amber/25 text-xs text-kairo-ink" key={`${r.label}-${r.x}-${r.y}`} style={place(r)} title={r.label}>梯</div>)}
							{!showFloor && plan.zones.map((zone, index) => (
								<div
									className={cn(
										'pointer-events-none z-10 rounded-sm border-2 border-kairo-ink/40 bg-kairo-surface/60',
										selection?.kind === 'zone' && selection.index === index && 'border-kairo-ink',
									)}
									aria-hidden="true"
									key={`zone-${zone.x}-${zone.y}`}
									style={place(zone)}
								>
									<span className="px-1 font-pixel text-[10px] text-kairo-ink-muted">
										{zone.label}
										{zone.floorKey && ` · ${pieceMap.get(zone.floorKey)?.label ?? ''}`}
									</span>
								</div>
							))}
							{!showFloor && plan.tiles.map((tile, index) => {
								const piece = pieceMap.get(tile.key)
								const picked = selection?.kind === 'tile' && selection.index === index
								if (tile.plot) {
									const { body, gate } = tile.plot
									return [...body, ...gate].map((i, n) => (
										<div
											className={cn('z-10 grid touch-none place-items-center overflow-hidden text-center text-[10px]/tight text-stone-900', n < body.length ? 'bg-emerald-200' : 'bg-amber-200', picked && 'ring-1 ring-kairo-ink', conflicts.has(tile) && 'ring-2 ring-kairo-rose')}
											key={`${tile.key}-${tile.x}-${tile.y}-${i}`}
											style={place({ h: 1, w: 1, x: tile.x + i % tile.w, y: tile.y + Math.floor(i / tile.w) })}
											title={`${piece?.label} · ${n < body.length ? '主体' : '出入口'}`}
										>
											{n === 0 ? piece?.label : i === gate[0] ? '出入口' : ''}
										</div>
									))
								}
								return (
									<div
										className={cn(
											'z-20 m-0.5 flex touch-none items-center justify-center overflow-hidden rounded-sm',
											'border border-kairo-ink/30 p-0.5 text-center text-[11px]/tight text-stone-900',
											picked && 'ring-2 ring-kairo-ink',
											conflicts.has(tile) && 'ring-2 ring-kairo-rose',
											selection?.kind === 'tile' && !picked && !highlighted.has(index) && 'opacity-50',
										)}
										aria-hidden="true"
										key={`${tile.key}-${tile.x}-${tile.y}`}
										style={{ ...place(tile), backgroundColor: `oklch(0.9 0.06 ${categoryHue(piece?.category)})` }}
									>
										<span className="line-clamp-2 break-all" title={piece?.label}>
											{tile.turned && '↻ '}
											{tile.direction !== undefined && arrows[tile.direction]}
											{piece?.label ?? tile.key}
										</span>
									</div>
								)
							})}
							{preview && (
								<div
									className={cn(
										'pointer-events-none z-30 rounded-sm border-2 border-dashed',
										previewOk ? 'border-kairo-ink/60' : 'border-kairo-rose',
									)}
									style={place({
										h: Math.max(1, Math.min(preview.h, plan.grid.h - Math.max(0, preview.y))),
										w: Math.max(1, Math.min(preview.w, plan.grid.w - Math.max(0, preview.x))),
										x: Math.max(0, preview.x),
										y: Math.max(0, preview.y),
									})}
									aria-hidden="true"
								/>
							)}
						</div>
					</div>

					<p className="text-sm text-kairo-ink-muted">
						{`${plan.tiles.length} ${unit}`}
						{total > 0 && ` · 合计价格 ${total.toLocaleString('zh-CN')}`}
						{!store && combos.length > 0 && ` · ${active.length} 个组合`}
					</p>

					{selectedTile && selectedPiece && (
						<Card>
							<CardContent className="flex flex-col gap-2 py-3">
								<div className="flex flex-wrap items-center gap-2">
									<span className="font-pixel text-sm text-kairo-ink">{selectedPiece.label}</span>
									{selectedPiece.category && <Badge variant="outline">{selectedPiece.category}</Badge>}
									{!markerMode && <Badge variant="outline">{selectedTile.plot ? `主体 ${selectedTile.plot.body.length} 格 · 出入口 ${selectedTile.plot.gate.length} 格` : `占地 ${selectedPiece.size}`}</Badge>}
								</div>
								{selectedPiece.href && (
									<a className={cn('text-sm underline underline-offset-2', accentStyle.text)} href={selectedPiece.href}>查看词条</a>
								)}
							</CardContent>
						</Card>
					)}

					{selectedZone && selection?.kind === 'zone' && (
						<Card>
							<CardContent className="flex flex-wrap items-center gap-2 py-3">
								<Input
									onChange={(event) => {
										const label = event.target.value.slice(0, 20)
										updatePlan({ ...plan, zones: plan.zones.map((zone, index) => index === selection.index ? { ...zone, label } : zone) })
									}}
									aria-label="区域名称"
									className="w-40"
									value={selectedZone.label}
								/>
								{floorKeys.length > 0 && (
									<select
										onChange={(event) => {
											const floorKey = event.target.value
											updatePlan({
												...plan,
												zones: plan.zones.map((zone, index) => {
													if (index !== selection.index) {
														return zone
													}
													return { h: zone.h, label: zone.label, w: zone.w, x: zone.x, y: zone.y, ...(floorKey && { floorKey }) }
												}),
											})
										}}
										aria-label="区域地面"
										className="rounded-md border border-kairo-border-hairline bg-kairo-paper px-2 py-1 text-sm text-kairo-ink"
										value={selectedZone.floorKey ?? ''}
									>
										<option value="">地面未定</option>
										{floorKeys.map(key => <option key={key} value={key}>{pieceMap.get(key)?.label ?? key}</option>)}
									</select>
								)}
								<span className="text-xs text-kairo-ink-muted">{`${selectedZone.w}×${selectedZone.h} 格`}</span>
							</CardContent>
						</Card>
					)}

					{!store && combos.length > 0 && (
						<section aria-labelledby="planner-combos" className="flex flex-col gap-2">
							<h2 className="font-pixel text-sm text-kairo-ink" id="planner-combos">{`凑成的组合（${active.length}）`}</h2>
							{active.length === 0 && <p className="text-sm text-kairo-ink-muted">还没有凑成组合。把组合里的设施放进同一个区域试试。</p>}
							<ul className="flex flex-col gap-1.5">
								{active.map(({ combo, members, zone }) => (
									<li
										className="
											flex flex-wrap items-center gap-2 rounded-md border border-kairo-border-hairline px-3 py-2 text-sm
											text-kairo-ink
										"
										key={`${zone}-${members.join('-')}-${combo.name}`}
									>
										<Badge variant={RATING_BADGE[combo.rating]}>{ratingLabels[combo.rating]}</Badge>
										<span>{combo.name}</span>
										<span className="text-kairo-ink-muted">{members.map(member => pieceMap.get(plan.tiles[member]?.key ?? '')?.label).join(' + ')}</span>
										{plan.zones[zone] && <span className="text-xs text-kairo-ink-muted">{plan.zones[zone].label}</span>}
										{combo.bonus && <span className="basis-full text-xs text-kairo-ink-muted">{combo.bonus}</span>}
									</li>
								))}
							</ul>
						</section>
					)}
				</div>
			</div>
		</div>
	)
}
