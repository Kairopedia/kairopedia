import type { Preset, Rect } from '@kairopedia/schema/grid'
import type { CSSProperties, ReactNode, Ref, RefObject, UIEvent } from 'react'

import type { Point } from '@/lib/layout-arrange'
import type { Look } from '@/lib/layout-drafts'
import type { Board, PlannerPiece, Tile } from '@/lib/layout-plan'

import { Button, cn, PixelCheckIcon, PixelFullScreenExitIcon, PixelFullScreenIcon, PixelMinusIcon, PixelPlusIcon, Toggle, ToggleGroup } from '@kairopedia/ui'
import { Fragment, memo, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { BLOCKED, blockedName, categoryColor, CLEARANCE, frame, groundPatches, highlight, isMirrored, namesBlocked, orientationMark, patches, place, sheetStyle, zoneLabelRow } from '@/lib/layout-view'
import { toggleFullScreen, useFullScreen } from '@/lib/use-screen'

/** Each has paper of its own under its color. Where two meet, both cover the line, and their colors would mix there. */
function Patch({ box, children, className }: { box: Rect, children: ReactNode, className: string }) {
	return (
		<div className="absolute bg-kairo-paper" style={frame(box)}>
			<div className={cn('grid size-full place-items-center overflow-hidden text-center text-[clamp(8px,calc(var(--cell)*.24),12px)]/tight', className)}>
				{/* Clear of the lines, which are drawn over the ground. */}
				<span className="z-1">{children}</span>
			</div>
		</div>
	)
}

interface GroundProps {
	bare?: boolean | undefined
	legend: Map<string, string>
	terrain: Preset
}

const Ground = memo(({ bare, legend, terrain }: GroundProps) => {
	const grounds = useMemo(() => groundPatches(terrain, legend), [legend, terrain])
	const blocked = useMemo(() => patches(terrain.blocked), [terrain])
	const named = namesBlocked(terrain)
	return (
		<>
			{grounds.map(({ label, ...box }) => (
				<Patch box={box} className={cn('text-kairo-ink-muted', legend.get(label) ?? 'bg-kairo-ink/5')} key={`${box.x}-${box.y}`}>
					{!bare && !legend.has(label) && label}
				</Patch>
			))}
			{blocked.map(({ label, ...box }) => (
				<Patch box={box} className={cn('text-kairo-ink', BLOCKED)} key={`${box.x}-${box.y}`}>
					{!bare && blockedName(label, named)}
				</Patch>
			))}
		</>
	)
})

/** The largest type that fits a name into a piece, on up to three lines. */
function nameSize(length: number, { h, w }: Pick<Tile, 'h' | 'w'>) {
	const rows = [1, 2, 3].map(lines => ({ lines, size: Math.min(w / Math.ceil(length / lines), h / lines / 1.25) }))
	const { lines } = rows.reduce((a, b) => b.size > a.size ? b : a)
	return `clamp(8px, min((var(--cell) * ${w} - 4px) / ${Math.ceil(length / lines)}, (var(--cell) * ${h} - 2px) / ${lines * 1.25}), 14px)`
}

/** A piece as it looks on the board: its sprite, or its name when it has none or the player reads names. */
export function PieceArt({ bare, built, look, piece, tile }: { bare?: boolean | undefined, built?: boolean | undefined, look: Look, piece?: PlannerPiece | undefined, tile: Pick<Tile, 'direction' | 'h' | 'key' | 'plot' | 'turned' | 'variant' | 'w'> }) {
	const mark = !bare && orientationMark(tile)
	const badge = mark && <span className="absolute top-0 left-0 rounded-br-[3px] bg-kairo-ink px-0.5 text-[min(10px,calc(var(--cell)*.28))]/tight text-kairo-paper">{mark}</span>
	if (look === 'image' && piece?.image) {
		return (
			<>
				<img alt="" className={cn('pointer-events-none absolute inset-0 size-full object-contain select-none', isMirrored(tile, piece) && '-scale-x-100')} decoding="async" draggable={false} src={piece.image.src} />
				{badge}
			</>
		)
	}
	if (bare) {
		return null
	}
	const label = piece?.label ?? tile.key
	// On a single row the arrow and the tick share a strip above the name.
	const strip = tile.h === 1 && (mark || built)
	const fontSize = nameSize([...label].length, strip ? { h: 0.65, w: tile.w } : tile)
	return (
		<>
			<span className={cn('line-clamp-3 px-px text-center leading-tight break-all text-stone-900', strip && 'mt-[min(12.5px,calc(var(--cell)*.35))]')} style={{ fontSize }}>{label}</span>
			{badge}
		</>
	)
}

interface TileProps {
	bare?: boolean | undefined
	built?: boolean | undefined
	conflict?: boolean | undefined
	faded?: boolean | undefined
	look: Look
	picked?: boolean | undefined
	piece?: PlannerPiece | undefined
	stranded?: boolean | undefined
	tile: Tile
}

const TileView = memo(({ bare, built, conflict, faded, look, picked, piece, stranded, tile }: TileProps) => {
	const art = <PieceArt bare={bare} built={built} look={look} piece={piece} tile={tile} />
	const ring = cn(stranded && 'ring-2 ring-kairo-amber', picked && 'ring-2 ring-kairo-sky-deep', conflict && 'ring-2 ring-kairo-rose')
	if (tile.plot) {
		const body = new Set(tile.plot.body)
		const cells = [...body, ...tile.plot.gate].map((i, n) => ({ gate: n >= body.size, x: i % tile.w, y: Math.floor(i / tile.w) }))
		// Unlike the center of a track, a gate can't be built over. Leave the top left for the arrow.
		const tick = built && cells.find(cell => cell.gate && (cell.x > 0 || cell.y > 0))
		return (
			<div className={cn('pointer-events-none absolute z-10', faded && 'opacity-30')} style={frame(tile)}>
				<div className={cn('absolute inset-0', built && 'opacity-65')}>
					{cells.map(({ gate: entry, x, y }) => (
						<div className={cn('absolute', entry ? 'bg-amber-200' : 'bg-emerald-200', ring)} key={`${x}-${y}`} style={frame({ h: 1, w: 1, x, y })} />
					))}
					<div className="absolute inset-0 grid place-items-center">{art}</div>
				</div>
				{tick && (
					<div className="absolute grid place-items-center" style={place({ ...tick, h: 1, w: 1 })}>
						<PixelCheckIcon className="size-[min(1.75rem,70%)] text-kairo-emerald-deep" />
					</div>
				)}
			</div>
		)
	}
	const drawn = look === 'image' && !!piece?.image
	return (
		<div
			className={cn('absolute z-20 cursor-pointer p-(--line)', built && 'bg-kairo-paper bg-clip-content', faded && 'opacity-30', ring && 'z-21', picked && 'touch-none')}
			style={frame(tile)}
			title={bare ? undefined : piece?.label}
		>
			<div
				className={cn(
					'relative grid size-full place-items-center overflow-hidden rounded-[3px] ring ring-kairo-border-soft',
					drawn && (picked ? 'bg-kairo-sky-soft' : 'bg-kairo-surface/70'),
					built && 'opacity-65',
					ring,
				)}
				style={drawn ? undefined : { backgroundColor: categoryColor(piece?.category) }}
			>
				{art}
			</div>
			{built && <PixelCheckIcon className="absolute top-0 right-0 size-[min(1.25rem,calc(var(--cell)*.4))] text-kairo-emerald-deep" />}
		</div>
	)
})

interface LayersProps {
	bare?: boolean
	board: Pick<Board, 'open' | 'tiles' | 'zones'>
	built?: ReadonlySet<number>
	clearance?: (Rect & { label: string })[]
	conflicts?: ReadonlySet<Tile>
	/** Tiles set back so the others stand out. */
	faded?: ReadonlySet<number> | undefined
	legend: Map<string, string>
	look: Look
	picked?: number | undefined
	pickedZone?: number | undefined
	pieces: Map<string, PlannerPiece>
	/** Tiles no road leads to. */
	stranded?: ReadonlyMap<Tile, string> | undefined
	terrain?: Preset | undefined
}

/** Everything that lies on a board: ground, zones and pieces. */
export const BoardLayers = memo(({ bare, board, built, clearance, conflicts, faded, legend, look, picked, pickedZone, pieces, stranded, terrain }: LayersProps) => (
	<>
		{terrain && <Ground bare={bare} legend={legend} terrain={terrain} />}
		{!bare && <div className="pointer-events-none absolute inset-0 -right-(--line) -bottom-(--line) opacity-25" style={sheetStyle} />}
		{terrain?.areas?.filter(({ id }) => !board.open?.includes(id)).flatMap(({ id, rects }) => rects.map(rect => (
			<div className="absolute border border-kairo-paper bg-kairo-ink/20" key={`${id}-${rect.x}-${rect.y}`} style={frame(rect)} />
		)))}
		{board.zones.map(zone => <div className="pointer-events-none absolute z-10 bg-kairo-violet/10" key={`${zone.x}-${zone.y}`} style={frame(zone)} />)}
		{board.tiles.map((tile, index) => (
			<TileView
				bare={bare}
				built={built?.has(index)}
				conflict={conflicts?.has(tile)}
				faded={faded?.has(index)}
				key={`${tile.key}-${tile.x}-${tile.y}`}
				look={look}
				picked={index === picked}
				piece={pieces.get(tile.key)}
				stranded={stranded?.has(tile)}
				tile={tile}
			/>
		))}
		{clearance?.map(rect => <div className={cn('pointer-events-none absolute z-20', CLEARANCE)} key={`${rect.label}-${rect.x}-${rect.y}`} style={frame(rect)} />)}
		{/* Over the pieces, since those along the edge of a zone lie on the same lines as its border. */}
		{board.zones.map((zone, index) => (
			<Fragment key={`${zone.x}-${zone.y}`}>
				<div
					className={cn(
						'pointer-events-none absolute z-20 rounded-[3px] border-2 border-dashed border-kairo-violet',
						index === pickedZone && 'border-solid border-kairo-violet-deep',
					)}
					style={frame(zone)}
				/>
				{!bare && (
					<div className="pointer-events-none absolute z-30 flex items-end px-1" style={place(zoneLabelRow(zone, board.zones))}>
						<span className="truncate rounded-[3px] bg-kairo-violet-soft px-1 text-[min(10px,calc(var(--cell)*.32))]/tight text-kairo-violet-deep">
							{[zone.label, zone.floorKey && pieces.get(zone.floorKey)?.label].filter(Boolean).join(' · ')}
						</span>
					</div>
				)}
			</Fragment>
		))}
	</>
))

/** A still picture that fills its frame with the part of the board worth showing. */
export function BoardPreview({ grid, ...layers }: { grid: Board['grid'] } & Omit<LayersProps, 'bare'>) {
	const view = highlight({ grid, tiles: layers.board.tiles })
	return (
		<div aria-hidden="true" className="@container-size grid size-full place-items-center overflow-hidden">
			<div
				style={{
					'--cell': `min(100cqw / ${view.w}, 100cqh / ${view.h}, 32px)`,
					'--line': '1px',
					'height': `calc(var(--cell) * ${view.h})`,
					'width': `calc(var(--cell) * ${view.w})`,
				} as CSSProperties}
				className="relative overflow-hidden bg-kairo-paper"
			>
				<div className="absolute" style={place({ ...grid, x: -view.x, y: -view.y })}>
					<BoardLayers {...layers} bare />
				</div>
			</div>
		</div>
	)
}

/** What the ground colors stand for. */
export function Legend({ grounds }: { grounds: [label: string, color: string][] }) {
	return grounds.length > 0 && (
		<ul className="flex flex-wrap gap-x-2 gap-y-1 rounded-[4px] bg-kairo-paper/85 px-1.5 py-1 text-[11px]/tight text-kairo-ink-muted">
			{grounds.map(([label, color]) => (
				<li className="flex items-center gap-1" key={label}>
					<span className={cn('size-2.5 rounded-xs', color)} />
					{label}
				</li>
			))}
		</ul>
	)
}

export function LookToggle({ look, onLook }: { look: Look, onLook: (look: Look) => void }) {
	return (
		<ToggleGroup aria-label="设施显示方式" className="gap-0.5" onValueChange={([next]) => next && onLook(next as Look)} value={[look]}>
			<Toggle className="px-2" size="sm" value="image" variant="flat">图片</Toggle>
			<Toggle className="px-2" size="sm" value="text" variant="flat">文字</Toggle>
		</ToggleGroup>
	)
}

/** Left out on an iPhone, which has no full screen for pages, and on an iPad, which ends it when a finger drags the board down. */
function FullScreenButton() {
	const full = useFullScreen()
	const label = full ? '退出全屏' : '全屏'
	const Icon = full ? PixelFullScreenExitIcon : PixelFullScreenIcon
	return document.fullscreenEnabled && !CSS.supports('-webkit-touch-callout', 'none') && (
		<Button aria-label={label} onClick={toggleFullScreen} size="icon-sm" title={label} variant="ghost"><Icon className="size-3.5" /></Button>
	)
}

export interface ViewportHandle {
	/** The cell in the middle of the view. */
	center: () => Point
	pan: (dx: number, dy: number) => void
	/** Brings a part of the board into view when any of it is hidden. */
	reveal: (rect: Rect) => void
}

interface ViewportProps {
	children: ReactNode
	/** Sits beside the zoom buttons. */
	controls?: ReactNode
	grid: Board['grid']
	/** The cell to start on when the whole board does not fit. */
	home: Point
	legend?: ReactNode
	message?: ReactNode
	ref?: Ref<ViewportHandle>
	rulers?: boolean
	sheetRef: RefObject<HTMLDivElement | null>
}

// Cell sizes in pixels. A board opens whole if its pieces stay recognizable that way, or else at a size to read them.
const SMALL = 24
const LEGIBLE = 30
const LARGE = 60
const LARGEST = 96
const EDGE = 12
// Room under the board for the legend and the buttons, so they never hide its last rows for good.
const FOOT = 56
const RULER = 18

function Ruler({ cell, count, side }: { cell: number, count: number, side: 'left' | 'top' }) {
	const step = cell >= 18 ? 1 : 5
	return (
		<div
			className={cn(
				'sticky z-30 bg-kairo-canvas font-label text-[10px] text-kairo-ink-muted tabular-nums',
				side === 'top' ? 'top-0 h-4.5' : 'left-0 w-4.5',
			)}
			aria-hidden="true"
		>
			{Array.from({ length: count }, (_, i) => i).filter(i => i === 0 || (i + 1) % step === 0).map(i => (
				<span
					className="absolute grid place-items-center"
					key={i}
					style={side === 'top' ? { height: RULER, left: i * cell, width: cell } : { height: cell, top: i * cell, width: RULER }}
				>
					{i + 1}
				</span>
			))}
		</div>
	)
}

/** A board that scrolls and zooms. Give it a `key` per map, so each map opens at its own size and place. */
export function BoardViewport({ children, controls, grid, home, legend, message, ref, rulers = false, sheetRef }: ViewportProps) {
	const scrollerRef = useRef<HTMLDivElement>(null)
	const [size, setSize] = useState({ h: 0, w: 0 })
	const [zoom, setZoom] = useState<null | number>(null)
	// The board point to hold under a screen point once the new size is drawn.
	const anchorRef = useRef<null | { board: Point, screen: Point }>(null)
	const settledRef = useRef(false)
	// The board point in the middle of the view. Until the view knows its size, the one it is going to open at.
	const centerRef = useRef(home)

	const margin = EDGE + (rulers ? RULER : 0)
	const whole = Math.max(4, Math.min((size.w - margin - EDGE) / grid.w, (size.h - margin - FOOT) / grid.h))
	const scale = zoom ?? (whole < SMALL ? LEGIBLE : Math.min(LARGE, whole))
	// Cells and lines take up whole pixels of the screen. Else the browser blurs the lines, but not the pieces between them.
	const cell = Math.floor(scale * devicePixelRatio) / devicePixelRatio
	const line = Math.max(1, Math.floor(devicePixelRatio)) / devicePixelRatio

	const boardPoint = (screen: Point): Point => {
		const box = sheetRef.current!.getBoundingClientRect()
		return { x: (screen.x - box.left) / cell, y: (screen.y - box.top) / cell }
	}
	const middle = ({ h, w } = size): Point => {
		const box = scrollerRef.current!.getBoundingClientRect()
		return { x: box.left + w / 2, y: box.top + h / 2 }
	}
	const hold = (board: Point, screen: Point) => {
		const at = boardPoint(screen)
		scrollerRef.current!.scrollLeft += (board.x - at.x) * cell
		scrollerRef.current!.scrollTop += (board.y - at.y) * cell
	}
	const zoomTo = (next: number, screen = middle(), board = boardPoint(screen)) => {
		anchorRef.current = { board, screen }
		setZoom(Math.min(LARGEST, Math.max(Math.min(whole, LEGIBLE), next)))
	}

	useImperativeHandle(ref, () => ({
		center: () => settledRef.current ? boardPoint(middle()) : centerRef.current,
		pan: (dx, dy) => scrollerRef.current?.scrollBy(dx, dy),
		reveal: (rect) => {
			const view = scrollerRef.current!.getBoundingClientRect()
			const from = boardPoint({ x: view.left, y: view.top })
			const to = boardPoint({ x: view.right, y: view.bottom })
			if (settledRef.current && rect.x >= from.x && rect.y >= from.y && rect.x + rect.w <= to.x && rect.y + rect.h <= to.y) {
				return
			}
			centerRef.current = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 }
			if (settledRef.current) {
				hold(centerRef.current, middle())
			}
		},
	}))

	const onScroll = ({ currentTarget: { clientHeight, clientWidth } }: UIEvent) => {
		// While the view changes its size, it is the browser that scrolls it, to stay on the board.
		if (clientHeight === size.h && clientWidth === size.w) {
			centerRef.current = boardPoint(middle())
		}
	}
	const onResize = useEffectEvent((to: typeof size) => {
		// What was in the middle stays there when a list opens under the board, or a phone is turned.
		if (settledRef.current) {
			anchorRef.current = { board: centerRef.current, screen: middle(to) }
			hold(centerRef.current, middle(to))
		}
		setSize(to)
	})
	useLayoutEffect(() => {
		const view = scrollerRef.current!
		const observer = new ResizeObserver(() => onResize({ h: view.clientHeight, w: view.clientWidth }))
		observer.observe(view)
		return () => observer.disconnect()
	}, [])

	useLayoutEffect(() => {
		if (size.w && !settledRef.current) {
			settledRef.current = true
			hold(centerRef.current, middle())
		}
		else if (anchorRef.current) {
			hold(anchorRef.current.board, anchorRef.current.screen)
			anchorRef.current = null
		}
	})

	const pinchRef = useRef<null | { board: Point, distance: number, scale: number }>(null)
	const onTouch = useEffectEvent((event: TouchEvent) => {
		const [a, b] = event.touches
		if (!a || !b) {
			pinchRef.current = null
			return
		}
		event.preventDefault()
		const screen = { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }
		const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
		// The same board point stays between the fingers, so two fingers pan as well as zoom.
		pinchRef.current ??= { board: boardPoint(screen), distance, scale }
		zoomTo(pinchRef.current.scale * distance / pinchRef.current.distance, screen, pinchRef.current.board)
	})
	const wheelRef = useRef(home)
	const onWheel = useEffectEvent((event: WheelEvent) => {
		// Trackpads report a pinch as a wheel with Control held.
		if (event.ctrlKey || event.metaKey) {
			event.preventDefault()
			const screen = { x: event.clientX, y: event.clientY }
			const board = boardPoint(screen)
			// While the pointer rests, one point is held through all the small steps, or what is rounded off each of them adds up.
			if (Math.hypot(board.x - wheelRef.current.x, board.y - wheelRef.current.y) * cell > 1) {
				wheelRef.current = board
			}
			zoomTo(scale * Math.exp(-event.deltaY / 200), screen, wheelRef.current)
		}
	})

	// React listens to these passively, which can't stop the page from zooming.
	useEffect(() => {
		const view = scrollerRef.current!
		const listening = new AbortController()
		const options = { passive: false, signal: listening.signal }
		for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) {
			view.addEventListener(type, event => onTouch(event), options)
		}
		view.addEventListener('wheel', event => onWheel(event), options)
		return () => listening.abort()
	}, [])

	const sheet = (
		<div
			className={cn('relative', cell * devicePixelRatio >= LARGE && '[&_img]:pixel-art')}
			ref={sheetRef}
			style={{ height: cell * grid.h, width: cell * grid.w }}
		>
			{children}
		</div>
	)
	return (
		<div className="@container-size relative size-full min-h-0 min-w-0 bg-kairo-canvas">
			<div className="size-full touch-pan-x touch-pan-y overflow-auto overscroll-contain" onScroll={onScroll} ref={scrollerRef}>
				<div className="grid min-h-full w-fit min-w-full place-content-center p-3 pb-14" style={{ '--cell': `${cell}px`, '--line': `${line}px` } as CSSProperties}>
					{rulers
						? (
								<div className="grid grid-cols-[auto_1fr]">
									<div className="sticky top-0 left-0 z-40 size-4.5 bg-kairo-canvas" />
									<Ruler cell={cell} count={grid.w} side="top" />
									<Ruler cell={cell} count={grid.h} side="left" />
									{sheet}
								</div>
							)
						: sheet}
				</div>
			</div>
			<div className="pointer-events-none absolute inset-x-2 top-2 z-40 grid place-items-center">{message}</div>
			{/* On a phone held upright, an open list leaves a strip of the board, and these would cover most of it. */}
			<div className="
				pointer-events-none absolute inset-x-2 bottom-2 z-40 flex items-end justify-between gap-2
				portrait:[@container(height<13rem)]:hidden
			"
			>
				{legend}
				<div className="pointer-events-auto ml-auto flex shrink-0 items-center gap-1.5">
					{controls}
					<div
						aria-label="缩放"
						className="flex items-center rounded-[6px] border border-kairo-border-hairline bg-kairo-paper p-0.5 shadow-[0_1px_0_0_var(--kairo-ledge)]"
						role="group"
					>
						<Button aria-label="缩小" onClick={() => zoomTo(scale / 1.3)} size="icon-sm" variant="ghost"><PixelMinusIcon className="size-3.5" /></Button>
						<Button className="px-1.5" onClick={() => zoomTo(whole)} size="sm" variant="ghost">全图</Button>
						<Button aria-label="放大" onClick={() => zoomTo(scale * 1.3)} size="icon-sm" variant="ghost"><PixelPlusIcon className="size-3.5" /></Button>
						<FullScreenButton />
					</div>
				</div>
			</div>
		</div>
	)
}
