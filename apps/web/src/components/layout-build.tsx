import type { MouseEvent } from 'react'

import type { ViewportHandle } from '@/components/layout-board'
import type { Look } from '@/lib/layout-drafts'
import type { PlannerGame } from '@/lib/layout-game'
import type { Board, PlannerPlan } from '@/lib/layout-plan'

import { covers, plotCells } from '@kairopedia/schema/grid'
import { ACCENT_STYLE, Badge, Button, cn, Dialog, DialogFooter, DialogHeader, DialogPopup, DialogTitle, DialogTrigger, Meter, MeterIndicator, MeterTrack, PixelCheckIcon, PixelChevronLeftIcon, PixelCopyIcon, PixelImageIcon, Spinner } from '@kairopedia/ui'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { BoardLayers, BoardViewport, Legend, LookToggle } from '@/components/layout-board'
import { PlannerSelect } from '@/components/layout-maps'
import { downloadBlob } from '@/lib/brand-kit'
import { readBuilt, saveBuilt } from '@/lib/layout-drafts'
import { costOf, goalName, goalStates, isHarmful, piecesOn, spotOf, titleOf } from '@/lib/layout-game'
import { drawPicture } from '@/lib/layout-picture'
import { encodePlan } from '@/lib/layout-plan'
import { visibleTerrain } from '@/lib/layout-terrain'
import { groundLegend, homeCell, sheetStyle } from '@/lib/layout-view'
import { formatNumber } from '@/lib/site'

function CopyLink({ game, plan }: { game: PlannerGame, plan: PlannerPlan }) {
	const [result, setResult] = useState('')
	const copy = async () => {
		const url = new URL(location.href)
		url.hash = `plan=${encodePlan(plan, game.anchor)}`
		try {
			await navigator.clipboard.writeText(url.href)
			setResult('已复制')
		}
		catch {
			setResult('请复制地址栏')
		}
		setTimeout(setResult, 2500, '')
	}
	return (
		<Button onClick={() => void copy()} variant="outline">
			<PixelCopyIcon className="
				size-3.5
				max-[22.5rem]:hidden
			"
			/>
			<span role="status">{result || '复制链接'}</span>
		</Button>
	)
}

async function savePicture(file: File) {
	// An iPhone puts a download among the files. Only its share sheet offers the album.
	if (CSS.supports('-webkit-touch-callout', 'none') && navigator.canShare?.({ files: [file] })) {
		// Closing the sheet without a choice is reported as an error.
		await navigator.share({ files: [file] }).catch(() => {})
	}
	else {
		downloadBlob(file, file.name)
	}
}

interface PictureProps {
	boards: Board[]
	game: PlannerGame
	look: Look
}

/** Draws maps as one picture, shown before it is saved so that a phone can also keep it with a long press. */
function Picture({ boards, game, look }: PictureProps) {
	const [picture, setPicture] = useState<'failed' | { file: File, src: string }>()
	const draw = async () => {
		try {
			// Apps such as WeChat keep a picture from a data address, but not from a blob one.
			const src = (await drawPicture(game, boards, look)).toDataURL()
			const blob = await (await fetch(src)).blob()
			const name = [game.name, ...boards.length === 1 ? [titleOf(game, boards[0]!)] : []].join(' ')
			setPicture({ file: new File([blob], `${name}.png`, { type: blob.type }), src })
		}
		catch {
			setPicture('failed')
		}
	}
	const onShow = useEffectEvent(draw)
	useEffect(() => void onShow(), [])

	return (
		<>
			<div className="grid min-h-40 place-items-center overflow-y-auto overscroll-contain bg-kairo-canvas">
				{picture === 'failed'
					? (
							<div className="flex flex-col items-center gap-3 text-xs text-kairo-ink-muted">
								<p role="alert">图片没画出来。</p>
								<Button
									onClick={() => {
										setPicture(undefined)
										void draw()
									}}
									size="sm"
									variant="outline"
								>
									再试一次
								</Button>
							</div>
						)
					: picture
						? <img alt={`${game.name}的布局图`} className="w-full" src={picture.src} />
						: <Spinner aria-label="正在画图" />}
			</div>
			{typeof picture === 'object' && (
				<DialogFooter>
					<span className="
						mr-auto hidden text-xs text-kairo-ink-muted
						pointer-coarse:inline
					"
					>
						长按图片也能保存
					</span>
					<Button onClick={() => void savePicture(picture.file)} variant={ACCENT_STYLE[game.accent].buttonVariant}>保存图片</Button>
				</DialogFooter>
			)}
		</>
	)
}

const ALL = 'all'

function SavePicture({ boards, game, look }: PictureProps) {
	const [map, setMap] = useState(ALL)
	return (
		<Dialog>
			<DialogTrigger render={<Button variant="outline" />}>
				<PixelImageIcon className="
					size-3.5
					max-[22.5rem]:hidden
				"
				/>
				存成图片
			</DialogTrigger>
			<DialogPopup className="max-h-[calc(100dvh-2rem)] w-[min(40rem,calc(100vw-2rem))]">
				<DialogHeader className="min-h-11 flex-row items-center justify-between gap-4 py-1.5">
					<DialogTitle className="shrink-0">存成图片</DialogTitle>
					{boards.length > 1 && (
						<PlannerSelect
							items={[{ label: `全部 ${boards.length} 张图`, value: ALL }, ...boards.map((board, index) => ({ label: titleOf(game, board), value: String(index) }))]}
							label="画哪张图"
							onChange={setMap}
							value={map}
						/>
					)}
				</DialogHeader>
				<Picture boards={map === ALL ? boards : [boards[Number(map)]!]} game={game} key={map} look={look} />
			</DialogPopup>
		</Dialog>
	)
}

interface BuildProps {
	game: PlannerGame
	look: Look
	/** Keeps a copy to change. Given when the layout is not the player's own. */
	onAdopt?: () => void
	onBack: () => void
	onLook?: ((look: Look) => void) | undefined
	plan: PlannerPlan
}

/** A finished layout to copy into the game: every piece with its place, ticked off as it gets built. */
export function BuildScreen({ game, look, onAdopt, onBack, onLook, plan }: BuildProps) {
	const boards = useMemo(() => {
		const order = game.maps.map(({ id }) => id)
		return [plan, ...plan.layers ?? []]
			.filter((board, index) => index === 0 || board.tiles.length > 0)
			.toSorted((a, b) => order.indexOf(a.preset?.layer ?? '') - order.indexOf(b.preset?.layer ?? ''))
	}, [game, plan])
	const [page, setPage] = useState(() => boards.indexOf(plan))
	const [built, setBuilt] = useState(() => readBuilt(game.id))
	const [pointed, setPointed] = useState<number>()
	const [clearing, setClearing] = useState(false)
	const sheetRef = useRef<HTMLDivElement>(null)
	const viewRef = useRef<ViewportHandle>(null)

	const board = boards[page]!
	const { grid, tiles } = board
	const pieces = piecesOn(game, board)
	const terrain = useMemo(() => visibleTerrain(board), [board])
	const legend = useMemo(() => groundLegend(terrain), [terrain])
	const spots = useMemo(() => tiles.map(tile => spotOf(game, board, tile)), [board, game, tiles])
	const ticked = useMemo(() => new Set(spots.flatMap((spot, index) => built.has(spot) ? [index] : [])), [built, spots])
	const done = useMemo(() => goalStates(game, board).flatMap(({ kind }, index) => kind === 'done' && !isHarmful(game.goals[index]!) ? [game.goals[index]!] : []), [board, game])

	const everySpot = boards.flatMap(item => item.tiles.map(tile => spotOf(game, item, tile)))
	const total = everySpot.length
	const count = everySpot.filter(spot => built.has(spot)).length
	const cost = boards.reduce((sum, item) => sum + costOf(game, item).total, 0)
	const received = onAdopt && `收到的布局 · ${titleOf(game, plan)}`
	const groups = [...Map.groupBy([...tiles.keys()].toSorted((a, b) => tiles[a]!.y - tiles[b]!.y || tiles[a]!.x - tiles[b]!.x), index => tiles[index]!.key)]

	const keep = (next: Set<string>) => {
		setBuilt(next)
		saveBuilt(game.id, next)
	}
	const toggle = (index: number) => {
		const next = new Set(built)
		if (!next.delete(spots[index]!)) {
			next.add(spots[index]!)
		}
		keep(next)
		setPointed(index)
	}
	const onBoard = (event: MouseEvent<HTMLDivElement>) => {
		const box = sheetRef.current!.getBoundingClientRect()
		const x = Math.floor((event.clientX - box.left) / box.width * grid.w)
		const y = Math.floor((event.clientY - box.top) / box.height * grid.h)
		const index = tiles.findLastIndex(tile => tile.plot ? plotCells(tile, grid.w).includes(y * grid.w + x) : covers(tile, x, y))
		if (index >= 0) {
			toggle(index)
		}
	}

	return (
		<div className="
			-mx-4 -mt-5 bg-kairo-paper
			sm:-mx-6 sm:-mt-7
			lg:mx-[calc((100%-min(100vw-4rem,84rem))/2)] lg:mt-0 lg:grid lg:h-[calc(100dvh-5.5rem)] lg:min-h-136 lg:grid-cols-[minmax(0,1fr)_23rem] lg:grid-rows-[auto_minmax(0,1fr)] lg:overflow-hidden lg:pixel-window
		"
		>
			<div className="
				sticky top-13 z-20 border-b border-kairo-border-hairline bg-kairo-paper
				sm:top-14
				lg:contents
			"
			>
				<div className="
					flex items-center gap-2 border-b border-kairo-border-hairline px-3 py-2
					lg:col-span-full
				"
				>
					{onAdopt
						? <Button aria-label="回到开始页" className="-ml-1.5" onClick={onBack} size="icon" title="回到开始页" variant="ghost"><PixelChevronLeftIcon className="size-4" /></Button>
						: (
								<Button onClick={onBack} variant="outline">
									<PixelChevronLeftIcon className="size-3.5" />
									返回修改
								</Button>
							)}
					{received && (
						<span className="
							min-w-0 truncate font-pixel text-xs text-kairo-ink
							max-sm:hidden
						"
						>
							{received}
						</span>
					)}
					<div className="ml-auto flex shrink-0 items-center gap-2">
						<CopyLink game={game} plan={plan} />
						{total > 0 && <SavePicture boards={boards.filter(item => item.tiles.length > 0)} game={game} look={look} />}
						{onAdopt && <Button onClick={onAdopt} variant={ACCENT_STYLE[game.accent].buttonVariant}>改成我的</Button>}
					</div>
				</div>
				<div className="
					h-[42svh] min-h-60
					lg:h-auto lg:min-h-0
				"
				>
					<BoardViewport
						controls={onLook && <LookToggle look={look} onLook={onLook} />}
						grid={grid}
						home={homeCell(board, game.anchor)}
						key={page}
						legend={<Legend grounds={[...legend]} />}
						ref={viewRef}
						sheetRef={sheetRef}
						rulers
					>
						{/* The list offers the same ticks to a keyboard. */}
						<div className="absolute inset-0 bg-kairo-paper select-none" onClick={onBoard} style={sheetStyle}>
							<BoardLayers board={board} built={ticked} legend={legend} look={look} picked={pointed} pieces={pieces} terrain={terrain} />
						</div>
					</BoardViewport>
				</div>
			</div>
			<div className="
				flex flex-col gap-4 p-4
				lg:overflow-y-auto lg:overscroll-contain lg:border-l lg:border-kairo-border-hairline
			"
			>
				<div className="flex flex-col gap-2">
					{received && (
						<p className="
							font-pixel text-xs text-kairo-ink
							sm:hidden
						"
						>
							{received}
						</p>
					)}
					<div className="flex items-baseline gap-3">
						<h2 className="font-pixel text-lg/tight text-kairo-ink">{`已建 ${count}/${total}`}</h2>
						{game.price && cost > 0 && <span className="text-xs text-kairo-ink-muted">{`共 ${formatNumber(cost)} ${game.price.unit}`.trim()}</span>}
						{count > 0 && <Button className="ml-auto" onClick={() => setClearing(true)} size="xs" variant="ghost">清空勾选</Button>}
					</div>
					<Meter aria-label="已建" max={Math.max(total, 1)} value={count}><MeterTrack className="h-2"><MeterIndicator /></MeterTrack></Meter>
					<p className="text-xs text-kairo-ink-muted">在游戏里建好一件就勾一件，点图上的也行。坐标是左上角那一格。</p>
				</div>
				{boards.length > 1 && (
					<PlannerSelect
						onChange={(value) => {
							setPage(Number(value))
							setPointed(undefined)
						}}
						heading="地图"
						items={boards.map((item, index) => ({ label: `${titleOf(game, item)} · ${item.tiles.length}`, value: String(index) }))}
						value={String(page)}
					/>
				)}
				{tiles.length === 0 && <p className="py-4 text-center text-xs text-kairo-ink-muted">这张图上还没有东西。</p>}
				<ul className="flex flex-col divide-y divide-kairo-border-hairline">
					{groups.map(([key, indexes]) => {
						const piece = pieces.get(key)
						const label = piece?.label ?? key
						return (
							<li className={cn('flex gap-2.5 py-1.5', indexes.length > 1 ? 'items-start' : 'items-center')} key={key}>
								{look === 'image' && piece?.image && (
									<span className="grid size-9 shrink-0 place-items-center">
										<img
											className="
												max-h-9 max-w-9 object-contain
												[@media(min-resolution:2dppx)]:pixel-art
											"
											alt=""
											loading="lazy"
											src={piece.image.src}
										/>
									</span>
								)}
								<div className={cn('flex min-w-0 grow gap-1.5', indexes.length > 1 ? 'flex-col' : 'items-center justify-between')}>
									<div className="flex flex-wrap items-baseline gap-x-2 text-sm text-kairo-ink">
										<span className="wrap-anywhere">{label}</span>
										{indexes.length > 1 && <span className="font-pixel text-xs text-kairo-ink-muted">{`×${indexes.length}`}</span>}
										{piece?.price !== undefined && <span className="text-xs text-kairo-ink-muted tabular-nums">{formatNumber(piece.price * indexes.length)}</span>}
									</div>
									<ul className="flex shrink-0 flex-wrap gap-1.5">
										{indexes.map((index) => {
											const { x, y } = tiles[index]!
											const on = ticked.has(index)
											const place = `${x + 1} 列 ${y + 1} 行`
											return (
												<li key={spots[index]}>
													<button
														className={cn(
															`
																flex h-7 cursor-pointer items-center gap-1.5 rounded-[5px] border px-2 text-xs tabular-nums
																transition-colors
																focus-visible:outline-2 focus-visible:outline-offset-2
															`,
															on
																? 'border-kairo-emerald/50 bg-kairo-emerald-soft text-kairo-emerald-deep'
																: `
																	border-kairo-border-hairline text-kairo-ink
																	hover:border-kairo-border-accent
																`,
															index === pointed && 'ring-2 ring-kairo-sky-deep',
														)}
														onClick={() => {
															toggle(index)
															viewRef.current?.reveal(tiles[index]!)
														}}
														aria-checked={on}
														aria-label={`${label}，${place}`}
														onPointerEnter={event => event.pointerType === 'mouse' && setPointed(index)}
														role="checkbox"
														type="button"
													>
														<span className={cn('grid size-3.5 place-items-center rounded-[3px] border', on ? 'border-transparent' : 'border-kairo-border-soft')}>
															{on && <PixelCheckIcon className="size-3.5" />}
														</span>
														{place}
													</button>
												</li>
											)
										})}
									</ul>
								</div>
							</li>
						)
					})}
				</ul>
				{done.length > 0 && (
					<section className="flex flex-col gap-2">
						<h3 className="font-pixel text-xs text-kairo-ink-muted">{`建成后成立 · ${done.length}`}</h3>
						<ul className="flex flex-col gap-1.5">
							{done.map(goal => (
								<li className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs text-kairo-ink-muted" key={goalName(game, goal)}>
									<Badge size="sm" variant="emerald">{goalName(game, goal)}</Badge>
									{goal.bonus}
								</li>
							))}
						</ul>
					</section>
				)}
			</div>
			{clearing && (
				<ConfirmDialog
					onConfirm={() => {
						setClearing(false)
						keep(new Set([...built].filter(spot => !everySpot.includes(spot))))
					}}
					action="清空"
					onClose={() => setClearing(false)}
					title="清空勾选？"
				>
					{`这份布局里勾好的 ${count} 件会变回没建。`}
				</ConfirmDialog>
			)}
		</div>
	)
}
