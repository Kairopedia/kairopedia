import type { AccentColor, ComboRating, Game } from '@kairopedia/schema'
import type { BadgeProps } from '@kairopedia/ui'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'

import { ACCENT_STYLE, Badge, Button, Card, CardContent, cn, Dialog, DialogBody, DialogFooter, DialogHeader, DialogPopup, DialogTitle, Input } from '@kairopedia/ui'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { linkRect, resizeRects } from '@/lib/layout-coordinates'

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

interface Tile {
	h: number
	key: string
	w: number
	x: number
	y: number
}

interface Zone {
	floorKey?: string
	h: number
	label: string
	w: number
	x: number
	y: number
}

type Preset = NonNullable<Game['layoutPresets']>[number]

export interface PlannerPlan {
	grid: { h: number, w: number }
	preset?: Preset | undefined
	tiles: Tile[]
	zones: Zone[]
}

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
	markerType?: Game['layoutMarkerType']
	pieces: PlannerPiece[]
	presets?: Game['layoutPresets']
	ratingLabels: Record<ComboRating, string>
	seed?: PlannerSeed
}

type Mode = { key: string, kind: 'place', rotated: boolean } | { kind: 'select' } | { kind: 'zone' }
type Selection = null | { index: number, kind: 'tile' | 'zone' }
interface Rect { h: number, w: number, x: number, y: number }

const RATING_BADGE: Record<ComboRating, NonNullable<BadgeProps['variant']>> = {
	bad: 'rose',
	creative: 'violet',
	good: 'emerald',
	great: 'amber',
	normal: 'sky',
	poor: 'rose',
}

const MIN_SIDE = 1
const MAX_SIDE = 70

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

function covers(rect: Rect, x: number, y: number): boolean {
	return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h
}

function overlaps(a: Rect, b: Rect): boolean {
	return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}

function fits(plan: PlannerPlan, rect: Rect, ignore?: number): boolean {
	return rect.x >= 0 && rect.y >= 0 && rect.x + rect.w <= plan.grid.w && rect.y + rect.h <= plan.grid.h
		&& !plan.preset?.blocked.some(cell => covers(rect, cell.x, cell.y))
		&& plan.tiles.every((tile, index) => index === ignore || !overlaps(tile, rect))
}

function clampSide(value: number): number {
	return Math.min(MAX_SIDE, Math.max(MIN_SIDE, Math.round(value) || MIN_SIDE))
}

function toBase64Url(text: string): string {
	let binary = ''
	for (const byte of new TextEncoder().encode(text)) {
		binary += String.fromCodePoint(byte)
	}
	return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): string {
	const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
	return new TextDecoder().decode(Uint8Array.from(binary, char => char.codePointAt(0)!))
}

/** The plan in the address, so a link brings it back. */
function encodePlan(plan: PlannerPlan, anchor: Game['layoutAnchor']): string {
	const toLink = <T extends Rect>(rect: T) => linkRect(plan.grid, rect, plan.preset && anchor)
	return toBase64Url(JSON.stringify({
		g: [plan.grid.w, plan.grid.h],
		p: plan.preset?.id,
		t: plan.tiles.map(toLink).map(tile => [tile.key, tile.x, tile.y, tile.w, tile.h]),
		v: 1,
		z: plan.zones.map(toLink).map(zone => [zone.x, zone.y, zone.w, zone.h, zone.label, zone.floorKey ?? '']),
	}))
}

function decodePlan(text: string, pieces: Map<string, PlannerPiece>, presets: Preset[], anchor: Game['layoutAnchor']): null | PlannerPlan {
	try {
		const data = JSON.parse(fromBase64Url(text)) as { g: [number, number], p?: string, t: [string, number, number, number, number][], v: number, z: [number, number, number, number, string, string][] }
		if (data.v !== 1) {
			return null
		}
		const grid = { h: clampSide(data.g[1]), w: clampSide(data.g[0]) }
		const preset = presets.find(item => item.id === data.p && item.w === grid.w && item.h === grid.h)
		const plan: PlannerPlan = { grid, preset, tiles: [], zones: [] }
		for (const [x, y, w, h, label, floorKey] of data.z) {
			plan.zones.push({ ...(floorKey && pieces.has(floorKey) && { floorKey }), ...linkRect(grid, { h, w, x, y }, preset && anchor), label: String(label).slice(0, 20) })
		}
		for (const [key, x, y, w, h] of data.t) {
			const piece = pieces.get(key)
			const turned = piece && piece.w === h && piece.h === w
			const tile = linkRect(grid, { h, key, w, x, y }, preset && anchor)
			if (piece && (turned || (piece.w === w && piece.h === h)) && fits(plan, tile)) {
				plan.tiles.push(tile)
			}
		}
		return plan
	}
	catch {
		return null
	}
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

const noPresets: Preset[] = []

export function LayoutPlanner({ accent, anchor, combos, floorKeys, markerType, pieces, presets = noPresets, ratingLabels, seed }: Props) {
	const markerMode = !!markerType
	const shelf = markerType === 'product'
	const unit = shelf ? '件商品' : markerMode ? '个标记' : '件设施'
	const accentStyle = ACCENT_STYLE[accent]
	const pieceMap = useMemo(() => new Map(pieces.map(piece => [piece.key, piece])), [pieces])
	const first = presets[0]
	const emptyPlan: PlannerPlan = { grid: { h: first?.h ?? 12, w: first?.w ?? 16 }, preset: first, tiles: [], zones: [] }
	const [plan, setPlan] = useState<PlannerPlan>(seed?.plan ?? emptyPlan)
	const cellRem = markerMode ? 3.5 : plan.grid.w <= 14 ? 3 : 2.25
	const [pending, setPending] = useState<null | PlannerPlan>(null)
	const [fromLink, setFromLink] = useState(false)
	const [mode, setMode] = useState<Mode>({ kind: 'select' })
	const [selection, setSelection] = useState<Selection>(null)
	const [hover, setHover] = useState<null | { x: number, y: number }>(null)
	const [drag, setDrag] = useState<null | { dx: number, dy: number, index: number, moved: boolean }>(null)
	const [zoneStart, setZoneStart] = useState<null | { x: number, y: number }>(null)
	const [query, setQuery] = useState('')
	const [category, setCategory] = useState('')
	const [notice, setNotice] = useState('')
	const gridRef = useRef<HTMLDivElement>(null)

	// A shared link wins over the starting layout. Reading the address waits for the browser.
	useEffect(() => {
		const match = /[#&]plan=([\w-]+)/.exec(window.location.hash)
		const linked = match?.[1] && decodePlan(match[1], pieceMap, presets, anchor)
		if (linked) {
			setPlan(linked)
			setFromLink(true)
		}
	}, [anchor, pieceMap, presets])
	useLayoutEffect(() => {
		const viewport = gridRef.current?.parentElement
		if (viewport && anchor === 'bottom-right') {
			viewport.scrollLeft = viewport.scrollWidth
			viewport.scrollTop = viewport.scrollHeight
		}
	}, [anchor, plan.grid.w, plan.grid.h])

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
	const placingSize = placing && mode.kind === 'place'
		? (mode.rotated ? { h: placing.w, w: placing.h } : { h: placing.h, w: placing.w })
		: undefined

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

	const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
		const cell = cellAt(event)
		if (!cell) {
			return
		}
		event.currentTarget.setPointerCapture(event.pointerId)
		if (mode.kind === 'place' && placingSize) {
			const rect = { ...placingSize, ...cell }
			if (fits(plan, rect)) {
				updatePlan({ ...plan, tiles: [...plan.tiles, { ...rect, key: mode.key }] })
				say('')
			}
			else {
				say('放不下：请检查边界、固定格和其他设施。')
			}
			return
		}
		if (mode.kind === 'zone') {
			setZoneStart(cell)
			return
		}
		const tileIndex = plan.tiles.findIndex(tile => covers(tile, cell.x, cell.y))
		if (tileIndex >= 0) {
			const tile = plan.tiles[tileIndex]!
			setSelection({ index: tileIndex, kind: 'tile' })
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
				const rect = { h: tile.h, w: tile.w, x: cell.x - drag.dx, y: cell.y - drag.dy }
				if (fits(plan, rect, drag.index)) {
					updatePlan({ ...plan, tiles: plan.tiles.map((item, index) => index === drag.index ? { ...item, ...rect } : item) })
				}
				else {
					say('放不下：请检查边界、固定格和其他设施。')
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
			if (plan.zones.some(zone => overlaps(zone, rect))) {
				say('区域不能互相重叠。')
			}
			else {
				const zones = [...plan.zones, { ...rect, label: `区域 ${plan.zones.length + 1}` }]
				updatePlan({ ...plan, zones })
				setSelection({ index: zones.length - 1, kind: 'zone' })
				setMode({ kind: 'select' })
			}
			setZoneStart(null)
		}
	}

	const removeSelected = () => {
		if (selection?.kind === 'tile') {
			updatePlan({ ...plan, tiles: plan.tiles.filter((_, index) => index !== selection.index) })
		}
		if (selection?.kind === 'zone') {
			updatePlan({ ...plan, zones: plan.zones.filter((_, index) => index !== selection.index) })
		}
		setSelection(null)
	}

	const rotate = () => {
		if (mode.kind === 'place') {
			setMode({ ...mode, rotated: !mode.rotated })
			return
		}
		const tile = selection?.kind === 'tile' ? plan.tiles[selection.index] : undefined
		if (!tile || selection?.kind !== 'tile') {
			return
		}
		const rect = { h: tile.w, w: tile.h, x: tile.x, y: tile.y }
		if (fits(plan, rect, selection.index)) {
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
		const rect = { h: tile.h, w: tile.w, x: tile.x + dx, y: tile.y + dy }
		if (fits(plan, rect, selection.index)) {
			updatePlan({ ...plan, tiles: plan.tiles.map((item, index) => index === selection.index ? { ...item, ...rect } : item) })
		}
	}

	const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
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
			setMode({ kind: 'select' })
			setSelection(null)
		}
	}

	const applyResize = (next: PlannerPlan) => {
		setPending(null)
		say('')
		setSelection(null)
		updatePlan(next)
	}

	const resize = ({ h, w }: PlannerPlan['grid'], preset?: Preset) => {
		const next: PlannerPlan = { grid: { h, w }, preset, tiles: [], zones: [] }
		next.tiles = resizeRects(plan.tiles, plan.grid, next.grid, anchor).filter(tile => fits(next, tile))
		next.zones = resizeRects(plan.zones, plan.grid, next.grid, anchor)
		if (next.tiles.length !== plan.tiles.length || next.zones.length !== plan.zones.length) {
			setPending(next)
			return
		}
		applyResize(next)
	}

	const copyLink = async () => {
		try {
			await navigator.clipboard.writeText(window.location.href)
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
			grid: plan.grid,
			preset: plan.preset?.id,
			tiles: plan.tiles.map(tile => ({ h: tile.h, ref: ref(tile.key), w: tile.w, x: tile.x, y: tile.y })),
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

	const selectedTile = selection?.kind === 'tile' ? plan.tiles[selection.index] : undefined
	const selectedPiece = selectedTile && pieceMap.get(selectedTile.key)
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
			return { h: tile.h, w: tile.w, x: hover.x - drag.dx, y: hover.y - drag.dy }
		}
		return null
	})()
	const previewOk = preview && ((mode.kind === 'zone' || zoneStart) ? !plan.zones.some(zone => overlaps(zone, preview)) : fits(plan, preview, drag?.index))

	return (
		<div className="flex flex-col gap-4 py-4">
			<div>
				<h2 className="font-pixel text-base text-kairo-ink">布局规划器</h2>
				<p className="mt-1 text-sm text-kairo-ink-muted">
					{shelf && '每格是货柜内的一个陈列位，整柜在店内占一格。'}
					{markerMode && !shelf && '示意模式：每个标记占一格，只表示相对位置，不代表实际占地。'}
					{!markerMode && '选设施放到网格上，R 键旋转。'}
					拖动可移动，Delete 删除。
					{pieces.some(piece => piece.size === '可变') && '占地可变的设施只标注起点，可用「画区域」预留空间。'}
					{combos.length > 0 && '画出区域后，区域里凑齐的组合会实时列出。'}
				</p>
				{seed && !fromLink && (
					<p className="mt-1 text-xs text-kairo-ink-muted">
						{`起始布局：${seed.title}（${seed.credit.author}）`}
						{seed.demo && '。这是演示用的示例，不是实机通关布局。'}
					</p>
				)}
			</div>

			<div className="flex flex-wrap items-center gap-2">
				<Button onClick={() => setMode({ kind: 'select' })} size="sm" variant={mode.kind === 'select' ? accentStyle.buttonVariant : 'outline'}>选择 / 移动</Button>
				<Button onClick={() => setMode({ kind: 'zone' })} size="sm" variant={mode.kind === 'zone' ? accentStyle.buttonVariant : 'outline'}>画区域</Button>
				{!markerMode && <Button disabled={mode.kind !== 'place' && !selectedTile} onClick={rotate} size="sm" variant="outline">旋转</Button>}
				<Button disabled={!selection} onClick={removeSelected} size="sm" variant="outline">删除</Button>
				<Button
					onClick={() => {
						setSelection(null)
						updatePlan({ ...plan, tiles: [], zones: [] })
					}}
					size="sm"
					variant="outline"
				>
					清空
				</Button>
				<Button onClick={() => void copyLink()} size="sm" variant="outline">复制链接</Button>
				<Button onClick={exportJson} size="sm" variant="outline">导出 JSON</Button>
			</div>
			<div className="flex flex-wrap items-center gap-2 text-sm text-kairo-ink-muted">
				{presets.length > 0 && (
					<label className="flex items-center gap-2">
						{shelf ? '货柜规格' : '画布尺寸'}
						<select
							onChange={(event) => {
								const preset = presets.find(item => item.id === event.target.value)
								resize(preset ?? plan.grid, preset)
							}}
							className="rounded-md border border-kairo-border-hairline bg-kairo-paper px-2 py-1 text-kairo-ink"
							value={plan.preset?.id ?? ''}
						>
							{presets.map(item => <option key={item.id} value={item.id}>{`${item.label} · ${item.w}×${item.h}`}</option>)}
							<option value="">自定义</option>
						</select>
					</label>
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
			{pending && (
				<Dialog onOpenChange={() => setPending(null)} open>
					<DialogPopup>
						<DialogHeader><DialogTitle>{`切换到 ${pending.grid.w}×${pending.grid.h}？`}</DialogTitle></DialogHeader>
						<DialogBody>
							{`有 ${plan.tiles.length - pending.tiles.length} ${unit}和 ${plan.zones.length - pending.zones.length} 个区域越界或占用固定格，切换后将被移除。`}
						</DialogBody>
						<DialogFooter>
							<Button onClick={() => setPending(null)} variant="outline">取消</Button>
							<Button onClick={() => applyResize(pending)} variant={accentStyle.buttonVariant}>移除并切换</Button>
						</DialogFooter>
					</DialogPopup>
				</Dialog>
			)}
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
					<Input onChange={event => setQuery(event.target.value)} placeholder={shelf ? '搜索商品' : markerMode ? '搜索标记' : '搜索设施'} value={query} />
					<select
						aria-label={shelf ? '商品分类' : '设施分类'}
						className="rounded-md border border-kairo-border-hairline bg-kairo-paper px-2 py-1 text-sm text-kairo-ink"
						onChange={event => setCategory(event.target.value)}
						value={category}
					>
						<option value="">全部分类</option>
						{categories.map(item => <option key={item} value={item}>{item}</option>)}
					</select>
					<ul className="flex max-h-96 flex-col gap-1 overflow-y-auto">
						{shown.map(piece => (
							<li key={piece.key}>
								<button
									className={cn(
										'flex w-full items-center justify-between gap-2 rounded-md border border-kairo-border-hairline',
										'px-2 py-1 text-left text-sm text-kairo-ink',
										mode.kind === 'place' && mode.key === piece.key && 'bg-kairo-surface',
									)}
									onClick={() => {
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
					<div className={anchor === 'bottom-right' ? 'max-h-[60dvh] overflow-auto' : 'overflow-x-auto'}>
						<div
							onPointerCancel={() => {
								setHover(null)
								setDrag(null)
								setZoneStart(null)
							}}
							style={{
								gridTemplateColumns: `repeat(${plan.grid.w}, ${cellRem}rem)`,
								gridTemplateRows: `repeat(${plan.grid.h}, ${cellRem}rem)`,
							}}
							aria-label={`布局网格，${plan.grid.w}×${plan.grid.h} 格`}
							className={cn('relative grid w-max gap-px rounded-md bg-kairo-border-hairline p-px select-none', (anchor !== 'bottom-right' || mode.kind !== 'select') && 'touch-none')}
							onKeyDown={onKeyDown}
							onPointerDown={onPointerDown}
							onPointerLeave={() => setHover(null)}
							onPointerMove={onPointerMove}
							onPointerUp={onPointerUp}
							ref={gridRef}
							role="application"
							tabIndex={0}
						>
							{Array.from({ length: plan.grid.w * plan.grid.h }, (_, cell) => (
								<div
									aria-hidden="true"
									className="bg-kairo-paper"
									key={`cell-${cell}`}
									style={place({ h: 1, w: 1, x: cell % plan.grid.w, y: Math.floor(cell / plan.grid.w) })}
								/>
							))}
							{plan.preset?.blocked.map(cell => (
								<div className="z-10 grid place-items-center bg-kairo-ink-muted text-xs text-kairo-paper" key={`${cell.x}-${cell.y}`} style={place({ ...cell, h: 1, w: 1 })}>
									{cell.label}
								</div>
							))}
							{plan.zones.map((zone, index) => (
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
							{plan.tiles.map((tile, index) => {
								const piece = pieceMap.get(tile.key)
								const picked = selection?.kind === 'tile' && selection.index === index
								return (
									<div
										className={cn(
											'z-20 m-0.5 flex touch-none items-center justify-center overflow-hidden rounded-sm',
											'border border-kairo-ink/30 p-0.5 text-center text-[11px]/tight text-kairo-ink',
											picked && 'ring-2 ring-kairo-ink',
											selection?.kind === 'tile' && !picked && !highlighted.has(index) && 'opacity-50',
										)}
										aria-hidden="true"
										key={`${tile.key}-${tile.x}-${tile.y}`}
										style={{ ...place(tile), backgroundColor: `oklch(0.9 0.06 ${categoryHue(piece?.category)})` }}
									>
										<span className="line-clamp-2 break-all" title={piece?.label}>{piece?.label ?? tile.key}</span>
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
						{` · ${active.length} 个组合`}
					</p>

					{selectedTile && selectedPiece && (
						<Card>
							<CardContent className="flex flex-col gap-2 py-3">
								<div className="flex flex-wrap items-center gap-2">
									<span className="font-pixel text-sm text-kairo-ink">{selectedPiece.label}</span>
									{selectedPiece.category && <Badge variant="outline">{selectedPiece.category}</Badge>}
									{!markerMode && <Badge variant="outline">{`占地 ${selectedPiece.size}`}</Badge>}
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

					{combos.length > 0 && (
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
