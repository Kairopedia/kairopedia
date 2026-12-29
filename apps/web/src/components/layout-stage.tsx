import type { ComboRange } from '@kairopedia/schema'
import type { Rect } from '@kairopedia/schema/grid'
import type { PointerEvent, ReactNode, RefObject } from 'react'

import type { ViewportHandle } from '@/components/layout-board'
import type { Footprint, Point } from '@/lib/layout-arrange'
import type { Look } from '@/lib/layout-drafts'
import type { ComboTarget, PlannerGame } from '@/lib/layout-game'
import type { PlannerPlan, Tile } from '@/lib/layout-plan'
import type { TerrainTool } from '@/lib/layout-terrain'

import { covers, doorsteps, findStranded, stepOf } from '@kairopedia/schema/grid'
import { cn } from '@kairopedia/ui'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'

import { BoardLayers, BoardViewport, Legend, PieceArt } from '@/components/layout-board'
import { previewCombos, ringOf } from '@/lib/layout-combos'
import { conflictsOn, goalOn, isHarmful, landingAt, piecesOn, putDown } from '@/lib/layout-game'
import { fits } from '@/lib/layout-plan'
import { visibleTerrain } from '@/lib/layout-terrain'
import { boxOf, CLEARANCE, clearanceOn, frame, groundLegend, homeCell, place, tileAt } from '@/lib/layout-view'

/** What a click on the board does. `inside` is a combo that waits for the zone to be drawn. */
export type Mode
	= | { inside?: ComboTarget, kind: 'zone' }
		| { key: string, kind: 'place', turns: number }
		| { kind: 'extend' | 'floors' | 'select' }
		| { kind: 'terrain', tool: TerrainTool }

export type Selection = { id: string, kind: 'area' } | { index: number, kind: 'tile' | 'zone' }

type Press
	= | { grab: Point, index: number, kind: 'move', screen: Point }
		| { kind: 'pan', screen: Point }
		| { kind: 'tap', screen: Point }

// Cells a door opens to, with and without a way to the port.
const DOORSTEP = 'border-2 border-dashed border-kairo-emerald-deep bg-kairo-emerald/30'
const DEAD_END = 'border-2 border-dashed border-kairo-amber bg-kairo-amber/30'
// Says beside the piece in hand what putting it down would do.
const NOTE = 'rounded-[4px] px-1.5 py-0.5 text-[11px]/tight whitespace-nowrap shadow-[0_1px_0_0_var(--kairo-ledge)]'

interface StageProps {
	/** Whether a box drawn between two cells would be accepted. */
	acceptsBox: (from: Point, to: Point) => boolean
	conflicts: ReadonlySet<Tile>
	controls?: ReactNode
	faded?: ReadonlySet<number> | undefined
	/** The floor under every piece. Given only while the player looks at floors. */
	floors?: Map<number, string> | undefined
	/** The piece in hand, sized the way it will be put down. */
	footprint?: Footprint & Pick<Tile, 'key' | 'plot'> | undefined
	game: PlannerGame
	look: Look
	message?: ReactNode
	mode: Mode
	onBox: (from: Point, to: Point) => void
	/** Asks whether a piece may be dragged. */
	onGrab: (index: number, grip: Point) => boolean
	onMove: (index: number, to: Point) => void
	onPick: (selection?: Selection) => void
	onPlace: (at: Point) => boolean
	/** Boxes around the combo in focus. */
	outlines: { box: Rect, done: boolean }[]
	plan: PlannerPlan
	range?: ComboRange | undefined
	selection?: Selection | undefined
	stranded: ReadonlyMap<Tile, string>
	viewRef: RefObject<null | ViewportHandle>
}

/** The board the player works on: choosing, placing and dragging pieces, and drawing boxes. */
export function Stage({ acceptsBox, conflicts, controls, faded, floors, footprint, game, look, message, mode, onBox, onGrab, onMove, onPick, onPlace, outlines, plan, range, selection, stranded, viewRef }: StageProps) {
	const { grid, preset, tiles, zones } = plan
	const pieces = piecesOn(game, plan)
	const sheetRef = useRef<HTMLDivElement>(null)
	const pressRef = useRef<null | Press>(null)
	const [pointer, setPointer] = useState<null | Point>(null)
	const [drag, setDrag] = useState<null | { grab: Point, index: number }>(null)
	const [corner, setCorner] = useState<null | Point>(null)
	const [home] = useState(() => homeCell(plan, game.anchor))

	const terrain = useMemo(() => visibleTerrain({ ...plan, tiles: tiles.filter(tile => !conflicts.has(tile)) }, floors), [conflicts, floors, plan, tiles])
	const recipes = useMemo(() => game.goals.flatMap(goal => goalOn(goal, plan).variants), [game, plan])
	const legend = useMemo(() => groundLegend(terrain, !!floors), [floors, terrain])
	const clearance = useMemo(() => clearanceOn(plan, game.presets), [game, plan])
	const drawing = mode.kind === 'zone' || mode.kind === 'terrain' || mode.kind === 'extend'

	const pointAt = (event: PointerEvent): Point => {
		const box = sheetRef.current!.getBoundingClientRect()
		return { x: (event.clientX - box.left) / box.width * grid.w, y: (event.clientY - box.top) / box.height * grid.h }
	}
	const cellAt = ({ x, y }: Point): Point => ({
		x: Math.max(0, Math.min(grid.w - 1, Math.floor(x))),
		y: Math.max(0, Math.min(grid.h - 1, Math.floor(y))),
	})
	/** Centers a piece on the pointer, or keeps the grip it was picked up by, without leaving the board. */
	const settle = (point: Point, { h, key, w }: Pick<Tile, 'h' | 'key' | 'w'>, grab = { x: w / 2, y: h / 2 }): Point => {
		const step = stepOf(preset, key)
		return {
			x: Math.max(0, Math.min(grid.w - w, Math.round((point.x - grab.x) / step) * step)),
			y: Math.max(0, Math.min(grid.h - h, Math.round((point.y - grab.y) / step) * step)),
		}
	}
	const hit = (cell: Point): Selection | undefined => {
		const tile = tileAt(plan, cell)
		const zone = zones.findIndex(item => covers(item, cell.x, cell.y))
		// A second tap can reach the floor even when furniture covers every cell.
		if (tile >= 0 && (zone < 0 || selection?.kind !== 'tile' || selection.index !== tile)) {
			return { index: tile, kind: 'tile' }
		}
		if (zone >= 0) {
			return { index: zone, kind: 'zone' }
		}
		const area = preset?.areas?.find(({ id, rects }) => !plan.open?.includes(id) && rects.some(rect => covers(rect, cell.x, cell.y)))
		return area && { id: area.id, kind: 'area' }
	}

	const release = () => {
		pressRef.current = null
		setCorner(null)
		setDrag(null)
	}
	// A keyboard edit can replace the tile at the held index before the pointer comes up.
	useLayoutEffect(() => release, [mode, plan])

	const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
		// A second finger means the player is zooming.
		if (!event.isPrimary) {
			release()
			return
		}
		if (event.button !== 0 || mode.kind === 'floors') {
			return
		}
		event.currentTarget.setPointerCapture(event.pointerId)
		const at = pointAt(event)
		const screen = { x: event.clientX, y: event.clientY }
		if (drawing) {
			setCorner(cellAt(at))
			setPointer(at)
			return
		}
		const index = mode.kind === 'select' ? tileAt(plan, cellAt(at)) : -1
		// A finger scrolls the board, so it can only drag a piece that is already chosen.
		const picked = selection?.kind === 'tile' && selection.index === index
		pressRef.current = index >= 0 && (event.pointerType === 'mouse' || picked)
			? { grab: { x: at.x - tiles[index]!.x, y: at.y - tiles[index]!.y }, index, kind: 'move', screen }
			: { kind: 'tap', screen }
	}

	const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
		if (!event.isPrimary) {
			return
		}
		const press = pressRef.current
		const screen = { x: event.clientX, y: event.clientY }
		const far = press && Math.hypot(screen.x - press.screen.x, screen.y - press.screen.y) > 4
		if (press?.kind === 'pan') {
			viewRef.current?.pan(press.screen.x - screen.x, press.screen.y - screen.y)
			pressRef.current = { kind: 'pan', screen }
			return
		}
		if (far && press.kind === 'tap') {
			pressRef.current = event.pointerType === 'mouse' ? { kind: 'pan', screen } : null
			return
		}
		if (far && press.kind === 'move' && !drag) {
			if (!onGrab(press.index, press.grab)) {
				pressRef.current = null
				return
			}
			setDrag({ grab: press.grab, index: press.index })
		}
		if (event.pointerType === 'mouse' || press || corner) {
			setPointer(pointAt(event))
		}
	}

	const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
		if (!event.isPrimary) {
			return
		}
		const at = pointAt(event)
		const press = pressRef.current
		const hovers = event.pointerType === 'mouse'
		let stays = hovers
		if (corner) {
			onBox(corner, cellAt(at))
		}
		else if (drag) {
			onMove(drag.index, settle(at, tiles[drag.index]!, drag.grab))
		}
		else if (press && press.kind !== 'pan') {
			if (footprint) {
				// After a tap that failed, the outline shows where the piece did not fit.
				stays = !onPlace(settle(at, footprint)) || hovers
			}
			else {
				onPick(hit(cellAt(at)))
			}
		}
		release()
		setPointer(stays ? at : null)
	}

	const held = drag ? tiles[drag.index] : footprint
	const landing = held && pointer ? landingAt(game, plan, { ...held, ...settle(pointer, held, drag?.grab) }, drag?.index) : undefined
	// Right after a piece is put down, the next one would hover over it and look like a mistake.
	const ghost = !drag && tiles.some(({ key, x, y }) => key === landing?.key && x === landing.x && y === landing.y) ? undefined : landing
	// Moving a piece can clear conflicts on both ends, replace a road or just repaint the ground.
	const preview = ghost && fits(plan, ghost, drag?.index, game.presets, conflicts) ? putDown(plan, ghost, drag?.index) : undefined
	const excluded = preview ? conflictsOn(game, preview) : conflicts
	const ghostFits = !!preview && !!ghost && !excluded.has(ghost)
	const self = preview && ghost ? preview.tiles.indexOf(ghost) : -1
	const gains = ghostFits && range && self >= 0
		? previewCombos(preview, recipes, range, self, excluded)
		: []
	const chosen = ghost ?? (selection?.kind === 'tile' && outlines.length === 0 ? tiles[selection.index] : undefined)
	const deadEnd = !!chosen && (preview ? findStranded(preset, preview.tiles.filter(tile => !excluded.has(tile))) : stranded).has(chosen)
	const steps = chosen ? doorsteps(preset, chosen).filter(({ x, y }) => x >= 0 && y >= 0 && x < grid.w && y < grid.h) : []
	const reach = chosen && !excluded.has(chosen) && range?.kind === 'square' && recipes.some(({ keys }) => keys.includes(chosen.key))
		? ringOf(chosen, range.side, grid)
		: undefined
	const box = drawing && pointer ? boxOf(corner ?? cellAt(pointer), cellAt(pointer)) : undefined
	const lifted = drag?.index
	const setBack = useMemo(() => lifted === undefined ? faded : new Set([...faded ?? [], lifted]), [faded, lifted])
	const grounds = [...legend]
	if (preset?.areas?.some(({ id }) => !plan.open?.includes(id))) {
		grounds.push(['未开放', 'bg-kairo-ink/20'])
	}
	if (clearance.length > 0) {
		grounds.push(['梯位，要空着', CLEARANCE])
	}
	if (ghost?.plot || tiles.some(tile => tile.plot)) {
		grounds.push(['出入口', 'bg-amber-200'])
	}
	if (steps.length > 0) {
		grounds.push(['门口', deadEnd ? DEAD_END : DOORSTEP])
	}

	return (
		<BoardViewport
			controls={controls}
			grid={grid}
			home={home}
			legend={<Legend grounds={grounds} />}
			message={message}
			ref={viewRef}
			sheetRef={sheetRef}
		>
			<div
				className={cn('absolute inset-0 bg-kairo-paper select-none', drawing
					? 'cursor-crosshair touch-none'
					: mode.kind === 'select'
						? `
							cursor-grab
							active:cursor-grabbing
						`
						: 'cursor-pointer')}
				aria-label={`布局网格，${grid.w}×${grid.h} 格`}
				onPointerCancel={release}
				onPointerDown={onPointerDown}
				onPointerLeave={() => !pressRef.current && !corner && setPointer(null)}
				onPointerMove={onPointerMove}
				onPointerUp={onPointerUp}
				role="application"
				tabIndex={0}
			>
				<BoardLayers
					board={floors ? { ...plan, tiles: [], zones: [] } : plan}
					clearance={clearance}
					conflicts={conflicts}
					faded={setBack}
					legend={legend}
					look={look}
					picked={selection?.kind === 'tile' ? selection.index : undefined}
					pickedZone={selection?.kind === 'zone' ? selection.index : undefined}
					pieces={pieces}
					stranded={stranded}
					terrain={terrain}
				/>
				{steps.map(cell => <div className={cn('pointer-events-none absolute z-30', deadEnd ? DEAD_END : DOORSTEP)} key={`${cell.x}-${cell.y}`} style={frame({ ...cell, h: 1, w: 1 })} />)}
				{selection?.kind === 'area' && preset?.areas?.find(({ id }) => id === selection.id)?.rects.map(rect => (
					<div className="pointer-events-none absolute z-20 border-2 border-kairo-sky-deep bg-kairo-sky/20" key={`${rect.x}-${rect.y}`} style={frame(rect)} />
				))}
				{outlines.map(({ box: rect, done }) => (
					<div
						className={cn(
							'pointer-events-none absolute z-20 rounded-[4px] border-2 border-dashed',
							done ? 'border-kairo-emerald-deep bg-kairo-emerald/10' : 'border-kairo-amber-deep bg-kairo-amber/10',
						)}
						key={`${rect.x}-${rect.y}-${rect.w}-${rect.h}`}
						style={frame(rect)}
					/>
				))}
				{reach && (
					<>
						<div className="pointer-events-none absolute z-10 bg-kairo-sky/10" style={frame(reach)} />
						<div className="pointer-events-none absolute z-20 rounded-[4px] border border-dashed border-kairo-sky-deep/60" style={frame(reach)} />
					</>
				)}
				{gains.flatMap(({ combo, members }) => members.filter(index => index !== self).map(index => (
					<div
						className={cn('pointer-events-none absolute z-30 rounded-[4px] border-2', isHarmful(combo) ? 'border-kairo-rose' : 'border-kairo-emerald')}
						key={`${combo.id}-${members.join()}-${index}`}
						style={frame(preview!.tiles[index]!)}
					/>
				)))}
				{ghost && (
					<div className="pointer-events-none absolute z-40 p-(--line)" style={frame(ghost)}>
						<div className={cn('relative isolate grid size-full place-items-center rounded-[3px] ring-2', !ghostFits ? 'bg-kairo-rose-soft/80 ring-kairo-rose' : deadEnd ? 'bg-kairo-amber-soft/80 ring-kairo-amber' : 'bg-kairo-sky-soft/70 ring-kairo-sky-deep')}>
							{ghost.plot?.gate.map(i => <div className="absolute -z-10 bg-amber-200" key={i} style={place({ h: 1, w: 1, x: i % ghost.w, y: Math.floor(i / ghost.w) })} />)}
							<PieceArt look={look} piece={pieces.get(ghost.key)} tile={ghost} />
						</div>
						{ghostFits && (gains.length > 0 || deadEnd) && (
							<div className={cn('absolute left-1/2 flex -translate-x-1/2 flex-col items-center gap-0.5', ghost.y > 0 && !(deadEnd && ghost.direction === 0) ? 'bottom-full mb-1' : 'top-full mt-1')}>
								{gains.slice(0, 3).map(({ combo, members }) => (
									<span className={cn(NOTE, isHarmful(combo) ? 'bg-kairo-rose-soft text-kairo-rose-deep' : 'bg-kairo-emerald-soft text-kairo-emerald-deep')} key={`${combo.id}-${members.join()}`}>
										{combo.name ?? combo.keys.map(key => pieces.get(key)?.label).join(' + ')}
									</span>
								))}
								{deadEnd && <span className={cn(NOTE, 'bg-kairo-amber-soft text-kairo-amber-deep')}>没接上路</span>}
							</div>
						)}
					</div>
				)}
				{box && (
					<div
						className={cn(
							'pointer-events-none absolute z-40 rounded-[3px] border-2 border-dashed',
							acceptsBox(corner ?? box, cellAt(pointer!)) ? 'border-kairo-sky-deep bg-kairo-sky/15' : 'border-kairo-rose bg-kairo-rose/15',
						)}
						style={frame(box)}
					/>
				)}
			</div>
		</BoardViewport>
	)
}
