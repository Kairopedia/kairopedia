import type { Preset, StationSection } from '@kairopedia/schema/grid'
import type { ReactNode } from 'react'

import type { ViewportHandle } from '@/components/layout-board'
import type { Mode, Selection } from '@/components/layout-stage'
import type { Point } from '@/lib/layout-arrange'
import type { Draft, Look } from '@/lib/layout-drafts'
import type { ComboTarget, PlannerGame, Target } from '@/lib/layout-game'
import type { Board, PlannerPlan } from '@/lib/layout-plan'

import { findStranded, overlaps, stationMap, stepOf, validPlatforms } from '@kairopedia/schema/grid'
import { ACCENT_STYLE, Button, cn, Kbd, PixelChevronDownIcon, PixelChevronLeftIcon, PixelChevronUpIcon, PixelRedoIcon, PixelUndoIcon, Popover, PopoverPopup, PopoverTrigger, Tabs, TabsList, TabsPanel, TabsTab } from '@kairopedia/ui'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { LookToggle } from '@/components/layout-board'
import { BuildScreen } from '@/components/layout-build'
import { GoalList, Results, Summary } from '@/components/layout-goals'
import { GroundPanel } from '@/components/layout-ground'
import { Inspector } from '@/components/layout-inspector'
import { MapPicker } from '@/components/layout-maps'
import { PieceList } from '@/components/layout-pieces'
import { Stage } from '@/components/layout-stage'
import { rangeBox } from '@/lib/layout-combos'
import { canTurn, clearPlan, comboNews, completeGoal, conflictsOn, costOf, extendRide, freshPlan, goalName, goalStates, hasGround, inHand, isStore, landingAt, misfit, putDown, removalError, switchImpact, switchMap, targetMembers, titleOf, turnsOf, unitOf } from '@/lib/layout-game'
import { blocksLowerFloor, fits, moveRestriction } from '@/lib/layout-plan'
import { restaurantFloor, terrainChange } from '@/lib/layout-terrain'
import { boxOf, homeCell } from '@/lib/layout-view'
import { usePlan } from '@/lib/use-plan'
import { useBeside, useMedia } from '@/lib/use-screen'

/** Without the theatre, none of the remaining props can stand in as the centre. */
function goalBox(game: PlannerGame, { goal }: ComboTarget, members: number[], plan: PlannerPlan, conflicts: ReadonlySet<Board['tiles'][number]>) {
	const { range } = game
	const pieces = members.map(member => plan.tiles[member]!)
	const keys = goal.variants[0]!.keys
	if (range?.kind === 'square' && range.hub === 'first' && keys.length > 2 && pieces[0]?.key !== keys[0]) {
		return undefined
	}
	return range && rangeBox(range, pieces, plan, conflicts)
}

const arrowKeys: Record<string, Point> = {
	ArrowDown: { x: 0, y: 1 },
	ArrowLeft: { x: -1, y: 0 },
	ArrowRight: { x: 1, y: 0 },
	ArrowUp: { x: 0, y: -1 },
}

interface EditorProps {
	draft?: Draft | undefined
	game: PlannerGame
	look: Look
	onLeave: () => void
	onLook?: ((look: Look) => void) | undefined
	/** Reports that another screen has taken the place of this one. */
	onTurnPage: () => void
	plan: PlannerPlan
	/** What the player came to put on this map. It goes there once, on arrival. */
	target?: Target | undefined
}

/** The map's name, and behind it everything about which map this is. */
function MapMenu({ game, onClear, onSwitch, plan }: {
	game: PlannerGame
	onClear: () => void
	onSwitch: (grid: Board['grid'], preset?: Preset) => void
	plan: PlannerPlan
}) {
	const others = plan.layers?.filter(board => board.tiles.length > 0) ?? []
	return (
		<Popover>
			<PopoverTrigger render={<Button className="min-w-0 shrink" variant="outline" />}>
				<span className="truncate">{titleOf(game, plan)}</span>
				<PixelChevronDownIcon className="size-3.5" />
			</PopoverTrigger>
			<PopoverPopup align="start" className="flex w-[min(20rem,calc(100vw-2rem))] flex-col gap-4">
				<MapPicker game={game} grid={plan.grid} onChange={onSwitch} preset={plan.preset} />
				{plan.preset?.note && <p className="text-xs/relaxed text-kairo-ink-muted">{plan.preset.note}</p>}
				{others.length > 0 && (
					<div className="flex flex-col gap-2">
						<h3 className="font-pixel text-xs text-kairo-ink-muted">这份布局里还有</h3>
						<ul className="flex flex-wrap gap-1.5">
							{others.map(board => (
								<li key={titleOf(game, board)}>
									<Button onClick={() => onSwitch(board.grid, board.preset)} size="sm" variant="outline">
										{`${titleOf(game, board)} · ${board.tiles.length} ${unitOf(game, board)}`}
									</Button>
								</li>
							))}
						</ul>
					</div>
				)}
				<Button className="self-start" onClick={onClear} size="sm" variant="outline">清空这张图</Button>
			</PopoverPopup>
		</Popover>
	)
}

/** Where a layout is planned: the board in the middle, what to put on it on one side, what it adds up to on the other. */
export function Editor({ draft, game, look, onLeave, onLook, onTurnPage, plan: opened, target }: EditorProps) {
	const { canRedo, canUndo, change, plan, redo, saved, settle, undo } = usePlan(game, opened, draft)
	const [building, setBuilding] = useState<boolean>(() => history.state?.building === true)
	const [mode, setMode] = useState<Mode>({ kind: 'select' })
	const [selection, setSelection] = useState<Selection>()
	const [focused, setFocused] = useState<ComboTarget>()
	const [tab, setTab] = useState('goals')
	const [notice, setNotice] = useState<{ bad: boolean, text: string }>()
	const [pending, setPending] = useState<ReturnType<typeof switchImpact>>()
	// Under the board the lists take room from it, so they fold away. An empty board has nothing to show yet.
	const [lists, setLists] = useState<'folded' | 'full' | 'half'>(plan.tiles.length === 0 && !target ? 'half' : 'folded')
	const beside = useBeside()
	const folded = !beside && lists === 'folded'
	const covered = !beside && lists === 'full'
	const wide = useMedia('(width >= 80rem)')
	const rootRef = useRef<HTMLDivElement>(null)
	const viewRef = useRef<ViewportHandle>(null)
	const accent = ACCENT_STYLE[game.accent].buttonVariant
	const { grid, preset, tiles, zones } = plan

	const conflicts = useMemo(() => conflictsOn(game, plan), [game, plan])
	const valid = useMemo(() => tiles.filter(tile => !conflicts.has(tile)), [conflicts, tiles])
	const cost = useMemo(() => costOf(game, [{ ...plan, tiles: valid }]).summary, [game, plan, valid])
	const states = useMemo(() => goalStates(game, plan, conflicts), [conflicts, game, plan])
	const stranded = useMemo(() => findStranded(preset, valid), [preset, valid])
	const floors = useMemo(() => preset && game.rules?.floorChange ? restaurantFloor(preset, valid, game.rules) : undefined, [game, preset, valid])
	const footprint = mode.kind === 'place' ? inHand(game, plan, mode) : undefined
	const picked = selection?.kind === 'tile' ? tiles[selection.index] : undefined
	const wanted = useMemo(() => new Set(game.goals.flatMap(({ variants }, index) =>
		target && ('goal' in target ? target.index === index : variants.some(({ keys }) => keys.includes(target.key))) ? [index] : [])), [game, target])

	const tabs = [
		...(states.length > 0 ? [{ label: '组合', value: 'goals' }] : []),
		{ label: unitOf(game, plan).slice(1), value: 'pieces' },
		...(hasGround(game, plan) ? [{ label: '地形', value: 'ground' }] : []),
		...(wide ? [] : [{ label: '结果', value: 'results' }]),
	]
	const shown = tabs.some(({ value }) => value === tab) ? tab : tabs[0]!.value

	const { faded, outlines } = useMemo(() => {
		const focus = focused && states[focused.index]
		const selected = focused && focused.goal !== game.goals[focused.index] && targetMembers(focused, states)
		const groups = selected ? [selected] : focus?.kind === 'done' ? focus.found.map(({ members }) => members) : focus ? [focus.members] : []
		const members = new Set(groups.flat())
		return {
			faded: members.size > 0 ? new Set([...tiles.keys()].filter(index => !members.has(index))) : undefined,
			outlines: groups.flatMap((group) => {
				const box = goalBox(game, focused!, group, plan, conflicts)
				return box ? [{ box, done: focus!.kind === 'done' }] : []
			}),
		}
	}, [conflicts, focused, game, plan, states, tiles])

	const say = (text: string, bad = false) => setNotice(text ? { bad, text } : undefined)
	useEffect(() => {
		const timer = notice && setTimeout(setNotice, 5000)
		return () => clearTimeout(timer)
	}, [notice])

	const reset = () => {
		setMode({ kind: 'select' })
		setSelection(undefined)
		setFocused(undefined)
	}
	/** Puts a changed plan on the board and says what that did to the combos. */
	const apply = (next: PlannerPlan, merge?: string) => {
		change(next, merge)
		say(comboNews(game, states, goalStates(game, next)))
	}
	const choose = (next: Mode) => {
		reset()
		setMode(next)
		say('')
		// Whatever is in hand is for the board.
		if (next.kind !== 'select') {
			setLists('folded')
		}
	}
	const hold = (key?: string) => choose(key ? { key, kind: 'place', turns: 0 } : { kind: 'select' })

	/** Shows another map, or this one from scratch. */
	const show = (next: PlannerPlan, news = '') => {
		setPending(undefined)
		reset()
		change(next)
		say(news)
	}
	const withinLimit = (next: PlannerPlan) => {
		if (validPlatforms([next, ...next.layers ?? []], game.presets))
			return true
		say('这座车站的站台已达到上限，请先把其他站台改成楼面。', true)
		return false
	}
	const goTo = (to: Board['grid'], map?: Preset, open?: string[]) => {
		const next = switchMap(game, plan, to, map, open)
		if (!withinLimit(next))
			return
		if (blocksLowerFloor(next, game.presets, plan)) {
			say(map?.insert ? '缩短船长会占用大型楼梯的上层预留格，请先拆除相关楼梯。' : '切换会挡住本层或相邻楼层的通路，请先处理相关设施。', true)
			return
		}
		const impact = switchImpact(game, plan, next)
		if (impact.lost.length || impact.conflicts) {
			setPending(impact)
		}
		else {
			show(next)
		}
	}
	const openArea = (id: string) => goTo(grid, preset, [...plan.open ?? [], id])

	const putAt = (at: Point) => {
		const tile = landingAt(game, plan, { ...footprint!, ...at })
		if (!fits(plan, tile, undefined, game.presets, conflicts)) {
			say(misfit(game, plan, tile), true)
			return false
		}
		apply(putDown(plan, tile))
		return true
	}
	const grab = (index: number, grip?: Point) => {
		const tile = tiles[index]!
		const reason = conflicts.has(tile) ? undefined : moveRestriction(plan, tile.key, grip && { ...grip, tile })
		if (reason) {
			setSelection({ index, kind: 'tile' })
			say(reason, true)
		}
		return !reason
	}
	const move = (index: number, to: Point, merge?: string) => {
		const tile = landingAt(game, plan, { ...tiles[index]!, ...to }, index)
		if (fits(plan, tile, index, game.presets, conflicts)) {
			const next = putDown(plan, tile, index)
			setSelection({ index: next.tiles.indexOf(tile), kind: 'tile' })
			setFocused(undefined)
			apply(next, merge)
		}
		else {
			say(misfit(game, plan, tile, index), true)
		}
	}
	const nudge = ({ x, y }: Point) => {
		if (selection?.kind === 'tile' && picked && grab(selection.index)) {
			const step = stepOf(preset, picked.key)
			// A road from an old link may stand between two steps. The nearer one that way comes first.
			const next = (from: number, way: number) => (way < 0 ? Math.ceil : Math.floor)(from / step + way) * step
			const to = { x: next(picked.x, x), y: next(picked.y, y) }
			if (to.x >= 0 && to.y >= 0 && to.x + picked.w <= grid.w && to.y + picked.h <= grid.h) {
				move(selection.index, to, `nudge ${selection.index}`)
			}
		}
	}
	const turn = () => {
		if (mode.kind === 'place') {
			if (canTurn(game, plan, mode.key)) {
				say('')
				setMode({ ...mode, turns: mode.turns + 1 })
			}
			return
		}
		if (selection?.kind !== 'tile' || !picked || !canTurn(game, plan, picked.key, picked)) {
			return
		}
		const turned = turnsOf(game, plan, picked).find(tile => fits(plan, tile, selection.index, game.presets, conflicts))
		if (turned) {
			const next = putDown(plan, turned, selection.index)
			setSelection({ index: next.tiles.indexOf(turned), kind: 'tile' })
			apply(next)
		}
		else {
			say('转不过来，旁边的位置不够。', true)
		}
	}
	const invalidates = (next: PlannerPlan) => tiles.some((tile, i) => !conflicts.has(tile) && !fits(next, tile, i, game.presets, conflicts))
	const remove = () => {
		if (selection?.kind === 'zone') {
			const next = { ...plan, zones: zones.toSpliced(selection.index, 1) }
			if (invalidates(next)) {
				say('移除区域后有设施不能放在原来的地面上，请先移开它们。', true)
				return
			}
			setSelection(undefined)
			apply(next)
		}
		else if (selection?.kind === 'tile' && picked) {
			const reason = removalError(game, plan, selection.index, conflicts.has(picked))
			if (reason) {
				say(reason, true)
				return
			}
			setSelection(undefined)
			setFocused(undefined)
			apply({ ...plan, tiles: tiles.toSpliced(selection.index, 1) })
		}
	}

	/** The plan with a box drawn on it, or the reason it can't be drawn there. */
	const draw = (from: Point, to: Point): PlannerPlan | string => {
		const box = boxOf(from, to)
		if (mode.kind === 'extend') {
			return extendRide(plan, from, to)
		}
		if (mode.kind === 'terrain') {
			return terrainChange(plan, mode.tool, box, game.presets)
		}
		if (zones.some(zone => overlaps(zone, box))) {
			return '区域不能互相重叠。'
		}
		const next = { ...plan, zones: [...zones, { ...box, label: `区域 ${zones.length + 1}` }] }
		return mode.kind === 'zone' && mode.inside
			? completeGoal(game, next, mode.inside.goal, box)?.plan ?? `这块放不下「${goalName(game, mode.inside.goal)}」，画大一点。`
			: next
	}
	const drawBox = (from: Point, to: Point) => {
		const next = draw(from, to)
		if (typeof next === 'string') {
			say(next, true)
			return
		}
		if (mode.kind === 'zone') {
			choose({ kind: 'select' })
			if (mode.inside) {
				setFocused(mode.inside)
			}
			else {
				setSelection({ index: zones.length, kind: 'zone' })
			}
		}
		apply(next)
	}

	/** Takes a list off the board that covers it, so the board can show what happens there. */
	const showBoard = () => setLists(now => now === 'full' ? 'half' : now)
	const focusOn = (combo?: ComboTarget, selected?: number[]) => {
		showBoard()
		setFocused(combo)
		const state = combo && states[combo.index]
		const members = selected ?? state?.found[0]?.members ?? state?.members ?? []
		const box = combo && goalBox(game, combo, members, plan, conflicts)
		const target = box ?? tiles[members[0] ?? -1]
		if (target) {
			viewRef.current?.reveal(target)
		}
	}
	const complete = ({ goal, index }: ComboTarget) => {
		showBoard()
		const range = game.range!
		const result = completeGoal(game, plan, goal, viewRef.current?.center() ?? homeCell(plan, game.anchor))
		// A room map starts as one zone and leaves nowhere to draw another.
		if (!result && range.kind === 'zone' && (zones.length === 0 || freshPlan(game, grid, preset).zones.length === 0)) {
			choose({ inside: { goal, index }, kind: 'zone' })
			say(zones.length > 0 ? '现有区域放不下。再拖出一个区域，组合会放进去。' : '先在图上拖出一个区域，组合会放进去。')
			return
		}
		if (!result) {
			say('附近放不下。先腾出空地、铺好路，或开放更多地块。', true)
			return
		}
		const list = (keys: string[]) => [...new Set(keys)].map(key => game.catalog.get(key)?.label).join('、')
		reset()
		change(result.plan)
		setFocused({ goal, index })
		say([
			result.added.length > 0 && `放了${list(result.added)}`,
			result.moved.length > 0 && `挪了${list(result.moved)}`,
			comboNews(game, states, goalStates(game, result.plan)),
		].filter(Boolean).join('，'))
		const members = result.members.map(member => result.plan.tiles[member]!)
		viewRef.current?.reveal(rangeBox(range, members, result.plan, conflictsOn(game, result.plan)) ?? members[0]!)
	}
	const onArrive = useEffectEvent(() => {
		if (!target) {
			return
		}
		if ('key' in target) {
			hold(target.key)
			say(`点空地放下「${game.catalog.get(target.key)!.label}」。`)
			return
		}
		const members = targetMembers(target, states)
		if (members) {
			focusOn(target, members)
			say(`这里已经有「${goalName(game, target.goal)}」了。`)
		}
		else {
			complete(target)
		}
	})
	// The target goes near the middle of the view, so the board has to be on the page first.
	// eslint-disable-next-line react/set-state-in-effect
	useEffect(() => onArrive(), [])

	const setSections = (sections: StationSection[]) => {
		const next = { ...plan, preset: stationMap(preset!, sections), sections }
		if (!withinLimit(next))
			return
		if (blocksLowerFloor(next, game.presets, plan) || invalidates(next)) {
			say('这样改会占用设施或跨层梯位，先移开它们。', true)
			return
		}
		apply(next)
	}
	const resetTerrain = (obstacles = plan.obstacles) => {
		const next = { ...plan, obstacles, terrain: undefined }
		if (blocksLowerFloor(next, game.presets, plan) || invalidates(next)) {
			say('恢复后会和设施冲突，先移开它们。', true)
			return
		}
		show(next)
	}
	const clear = () => {
		const next = clearPlan(game, plan)
		if (typeof next === 'string')
			say(next, true)
		else show(next, '清空了，可以撤销。')
	}

	const travel = (step: () => PlannerPlan) => {
		const next = step()
		setSelection(undefined)
		setFocused(undefined)
		say('')
		// A tool or a piece may not exist on the other map.
		if (next.preset?.id !== preset?.id) {
			setMode({ kind: 'select' })
		}
	}
	const onKey = useEffectEvent((event: KeyboardEvent) => {
		const target = event.target as HTMLElement
		// A button that a click removes or disables hands its focus to the page.
		const here = target === document.body || rootRef.current?.contains(target)
		if (!here || building || pending || event.altKey || target.closest('input, textarea')) {
			return
		}
		const key = event.key.toLowerCase()
		if (event.metaKey || event.ctrlKey) {
			const back = key === 'z' && !event.shiftKey
			if (key !== 'z' && key !== 'y') {
				return
			}
			event.preventDefault()
			if (back ? canUndo : canRedo) {
				travel(back ? undo : redo)
			}
			return
		}
		const step = arrowKeys[event.key]
		if (step && target.getAttribute('role') === 'application') {
			event.preventDefault()
			nudge(step)
		}
		else if (key === 'delete' || key === 'backspace') {
			remove()
		}
		else if (key === 'escape') {
			choose({ kind: 'select' })
		}
		else if (key === 'r') {
			turn()
		}
	})

	const onPage = useEffectEvent((next: boolean) => {
		if (next !== building) {
			setBuilding(next)
			onTurnPage()
		}
	})
	useEffect(() => {
		const listening = new AbortController()
		const { signal } = listening
		window.addEventListener('keydown', event => onKey(event), { signal })
		window.addEventListener('popstate', () => onPage(history.state?.building === true), { signal })
		return () => listening.abort()
	}, [])

	if (building) {
		return <BuildScreen game={game} look={look} onBack={() => history.back()} onLook={onLook} plan={plan} />
	}

	const leave = () => {
		settle()
		onLeave()
	}
	const comboAt = (index: number) => ({ goal: game.goals[index]!, index })
	const actions = { focused: focused?.index, onArrange: (index: number) => complete(comboAt(index)), onFocus: (index?: number) => focusOn(index === undefined ? undefined : comboAt(index)), onHold: hold }
	const results = <Results {...actions} cost={cost} game={game} look={look} only={states.length > 0 ? picked?.key : undefined} plan={plan} states={states} />
	const hint: ReactNode = conflicts.size > 0
		? <span className="text-xs text-kairo-rose-deep" role="alert">{`红框的 ${conflicts.size} 件没法照这样建，点它看原因。`}</span>
		: stranded.size > 0
			? (
					<button
						className="
							cursor-pointer text-left text-xs text-kairo-amber-deep underline decoration-dotted underline-offset-4
							focus-visible:outline-2 focus-visible:outline-offset-2
						"
						onClick={() => {
							const index = tiles.findIndex(tile => stranded.has(tile))
							setSelection({ index, kind: 'tile' })
							viewRef.current?.reveal(tiles[index]!)
						}}
						type="button"
					>
						{`橙框的 ${stranded.size} 件没接上路，点这里看原因`}
					</button>
				)
			: tiles.length === 0
				? <span className="text-xs text-kairo-ink-muted">{states.length > 0 ? '挑一组想凑的组合，或者自己选设施，点空地放下。' : `选${unitOf(game, plan).slice(1)}，点空地放下。`}</span>
				: wide
					? (
							<span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-kairo-ink-muted">
								<span>拖动可以挪位置</span>
								{tiles.some(({ key }) => canTurn(game, plan, key)) && (
									<span className="flex items-center gap-1.5">
										<Kbd>R</Kbd>
										旋转
									</span>
								)}
								<span className="flex items-center gap-1.5">
									<Kbd>Del</Kbd>
									删除
								</span>
							</span>
						)
					: (
							<button
								onClick={() => {
									setTab('results')
									setLists('half')
								}}
								className="cursor-pointer"
								title="看结果"
								type="button"
							>
								<Summary cost={cost} game={game} plan={plan} states={states} />
							</button>
						)

	return (
		<Tabs
			className={cn(
				'grid size-full gap-0 bg-kairo-paper',
				beside
					? 'grid-cols-[18rem_minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto]'
					: 'grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto_fit-content(min(55%,29rem))]',
				// Behind a list the board is as small as it can get, so what it is asked to show there stays in view.
				covered && 'grid-rows-[auto_minmax(0,1fr)_auto_min(55%,29rem)]',
				wide && 'grid-cols-[18rem_minmax(0,1fr)_18rem]',
			)}
			onValueChange={(value) => {
				setTab(value as string)
				setLists('half')
			}}
			ref={rootRef}
			value={folded ? null : shown}
		>
			<div className="
				col-span-full flex items-center gap-1.5 border-b border-kairo-border-hairline px-3 py-2
				sm:gap-2
			"
			>
				<Button aria-label="回到开始页" className="-ml-1.5" onClick={leave} size="icon" title="回到开始页" variant="ghost"><PixelChevronLeftIcon className="size-4" /></Button>
				<MapMenu game={game} onClear={clear} onSwitch={goTo} plan={plan} />
				<Button aria-keyshortcuts="Control+Z Meta+Z" aria-label="撤销" disabled={!canUndo} onClick={() => travel(undo)} size="icon" title="撤销（Ctrl / ⌘ + Z）" variant="ghost"><PixelUndoIcon className="size-4" /></Button>
				<Button aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y" aria-label="重做" disabled={!canRedo} onClick={() => travel(redo)} size="icon" title="重做（Ctrl / ⌘ + Shift + Z）" variant="ghost"><PixelRedoIcon className="size-4" /></Button>
				<span
					className={cn('ml-auto text-xs', saved === false
						? 'text-kairo-rose-deep'
						: `
							text-kairo-ink-muted
							max-sm:hidden
						`)}
					role="status"
				>
					{saved === undefined ? '' : saved ? '自动存在这台设备' : '没存上，请复制链接留底'}
				</span>
				<Button
					onClick={() => {
						settle()
						history.pushState({ ...history.state, building: true, mine: true }, '')
						setBuilding(true)
						onTurnPage()
					}}
					className="max-sm:ml-auto"
					variant={accent}
				>
					照着搭
					<span className="max-sm:hidden"> / 分享</span>
				</Button>
			</div>
			<div className={cn('row-start-2 min-h-0', beside ? 'col-start-2' : 'col-start-1', covered && 'invisible')}>
				<Stage
					message={(
						<div role="status">
							{notice && (
								<p className={cn(
									'rounded-[5px] border px-3 py-1.5 text-xs shadow-[0_1px_0_0_var(--kairo-ledge)]',
									notice.bad
										? 'border-kairo-rose/40 bg-kairo-rose-soft text-kairo-rose-deep'
										: 'border-kairo-border-hairline bg-kairo-paper text-kairo-ink',
								)}
								>
									{notice.text}
								</p>
							)}
						</div>
					)}
					onPick={(next) => {
						setSelection(next)
						setFocused(undefined)
						setLists('folded')
						say('')
					}}
					acceptsBox={(from, to) => typeof draw(from, to) !== 'string'}
					conflicts={conflicts}
					controls={onLook && <LookToggle look={look} onLook={onLook} />}
					faded={faded}
					floors={mode.kind === 'floors' ? floors : undefined}
					footprint={footprint}
					game={game}
					key={preset?.id ?? `${grid.w} ${grid.h}`}
					look={look}
					mode={mode}
					onBox={drawBox}
					onGrab={grab}
					onMove={move}
					onPlace={putAt}
					outlines={outlines}
					plan={plan}
					range={isStore(plan) ? undefined : game.range}
					selection={selection}
					stranded={stranded}
					viewRef={viewRef}
				/>
			</div>
			<div
				className={cn(`
					row-start-3 flex min-h-13 items-center gap-3 border-t border-kairo-border-hairline px-3 py-1.5
					empty:hidden
				`, beside ? 'col-start-2' : 'col-start-1', covered && 'invisible')}
			>
				<Inspector
					onZone={(patch) => {
						const { index } = selection as { index: number }
						const zone = { ...zones[index]!, ...patch }
						const next = { ...plan, zones: zones.with(index, zone) }
						if (patch.label === undefined) {
							if (invalidates(next)) {
								say('换地面后有设施不能留在这里，请先移开它们。', true)
								return
							}
							apply(next)
						}
						else {
							change(next, `label ${index}`)
						}
					}}
					floors={floors}
					game={game}
					look={look}
					mode={mode}
					onDone={() => choose({ kind: 'select' })}
					onOpenArea={openArea}
					onRemove={remove}
					onTurn={turn}
					plan={plan}
					selection={selection}
					trouble={picked && conflicts.has(picked) ? misfit(game, plan, picked, (selection as { index: number }).index) : undefined}
					warning={picked && stranded.get(picked)}
				>
					{/* An open list leaves the board little room. The hints about the board wait until it is folded. */}
					{(beside || folded || tiles.length === 0) && hint}
				</Inspector>
			</div>
			<div className={cn('col-start-1 flex min-h-0 flex-col border-kairo-border-hairline', beside
				? 'row-span-2 row-start-2 border-r'
				: covered
					? 'row-span-3 row-start-2 pt-2'
					: `
						row-start-4
						[:empty+&]:border-t [:empty+&]:pt-2
					`)}
			>
				<div className={cn('flex items-center gap-1 px-3', beside ? 'pt-3' : 'pb-2', tabs.length === 1 && 'hidden')}>
					<TabsList className="
						flex grow
						*:flex-1
					"
					>
						{tabs.map(({ label, value }) => <TabsTab key={value} onClick={() => value === shown && setLists(folded ? 'half' : 'folded')} value={value}>{label}</TabsTab>)}
					</TabsList>
					{!beside && (
						<Button aria-label={folded ? '展开列表' : '收起列表'} className="-mr-1.5" onClick={() => setLists(folded ? 'half' : 'folded')} size="icon" variant="ghost">
							{folded ? <PixelChevronUpIcon className="size-4" /> : <PixelChevronDownIcon className="size-4" />}
						</Button>
					)}
				</div>
				<TabsPanel
					className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain border-kairo-border-hairline p-3', !beside && 'border-t')}
					key={shown}
					// The keyboard of a phone covers half of it, and with that most of a list half as tall.
					onFocus={event => event.target.matches('[type=search]') && setLists('full')}
					value={shown}
					keepMounted
				>
					{shown === 'goals' && <GoalList {...actions} first={wanted} game={game} look={look} plan={plan} states={states} />}
					{shown === 'pieces' && <PieceList game={game} held={footprint?.key} key={String(isStore(plan))} look={look} onHold={hold} plan={plan} />}
					{shown === 'ground' && (
						<GroundPanel
							game={game}
							mode={mode}
							onMode={choose}
							onObstacles={() => resetTerrain(!plan.obstacles)}
							onOpen={areas => goTo(grid, preset, areas)}
							onReset={() => resetTerrain()}
							onSections={setSections}
							plan={plan}
						/>
					)}
					{shown === 'results' && results}
				</TabsPanel>
			</div>
			{wide && <aside aria-label="结果" className="col-start-3 row-span-2 row-start-2 overflow-y-auto overscroll-contain border-l border-kairo-border-hairline p-4">{results}</aside>}
			{pending && (
				<ConfirmDialog action={pending.lost.length ? '切换并移除' : '仍要切换'} onClose={() => setPending(undefined)} onConfirm={() => show(pending.plan)} title={`切换到「${titleOf(game, pending.plan)}」？`}>
					{pending.lost.length > 0 && `那边放不下的会移除：${pending.lost.join('、')}。`}
					{pending.conflicts > 0 && `${pending.conflicts} 件会出现冲突，保留在图上但不计入施工。`}
					切换后可以撤销。
				</ConfirmDialog>
			)}
		</Tabs>
	)
}
