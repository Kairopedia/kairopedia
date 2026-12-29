import type { ComboRating } from '@kairopedia/schema'
import type { BadgeProps } from '@kairopedia/ui'
import type { ReactNode } from 'react'

import type { Goal, GoalState } from '@/lib/layout-combos'
import type { Look } from '@/lib/layout-drafts'
import type { PlannerGame } from '@/lib/layout-game'
import type { PlannerPlan } from '@/lib/layout-plan'

import { onZoneFloor } from '@kairopedia/schema/grid'
import { Badge, Button, cn, Input, PixelArrowUpRightIcon } from '@kairopedia/ui'
import { useState } from 'react'

import { catalogSearch } from '@/lib/catalog-search'
import { contains } from '@/lib/layout-combos'
import { goalName, goalOn, isHarmful, piecesOn, unitOf } from '@/lib/layout-game'

const RATING_BADGE: Record<ComboRating, NonNullable<BadgeProps['variant']>> = {
	bad: 'rose',
	creative: 'violet',
	good: 'emerald',
	great: 'amber',
	normal: 'sky',
	poor: 'rose',
}

export interface GoalActions {
	/** The goal the board highlights, as an index into the game's goals. */
	focused?: number | undefined
	/** Completes a goal on the board. */
	onArrange: (index: number) => void
	onFocus: (index?: number) => void
	/** Takes a piece in hand, to put down by the player. */
	onHold: (key: string) => void
}

interface GoalContext extends GoalActions {
	game: PlannerGame
	look: Look
	plan: PlannerPlan
	states: GoalState[]
}

function PieceName({ className, game, look, piece: key }: { className?: string, game: PlannerGame, look: Look, piece: string }) {
	const piece = game.catalog.get(key)
	return (
		<span className={cn('inline-flex min-w-0 items-center gap-1', className)}>
			{look === 'image' && piece?.image && <img alt="" className="size-6 shrink-0 object-contain" loading="lazy" src={piece.image.src} />}
			<span className="wrap-anywhere">{piece?.label ?? key}</span>
		</span>
	)
}

/** What a combo is made of. Any one of several pieces can fill some slots. */
export function Recipe({ full, game, goal, look }: { full: boolean, goal: Goal } & Pick<GoalContext, 'game' | 'look'>) {
	if (goal.variants[0]!.productSlots) {
		return <span className="text-xs text-kairo-ink-muted">同一排放 3 款不同商品，温度须一致。</span>
	}
	const slots = goal.slots.length > 0 ? goal.slots : goal.variants[0]!.keys.map(key => [key])
	return (
		<span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-kairo-ink">
			{slots.map((keys, i) => (
				// The slots of a goal never change order, and two of them may hold the same piece.
				// eslint-disable-next-line react/no-array-index-key
				<span className="inline-flex flex-wrap items-center gap-x-1.5" key={`${keys.join()}-${i}`}>
					{i > 0 && <span className="text-kairo-ink-muted">+</span>}
					{(full ? keys : keys.slice(0, 1)).map((key, n) => (
						<span className="inline-flex items-center gap-1.5" key={key}>
							{n > 0 && <span className="text-kairo-ink-muted">或</span>}
							<PieceName game={game} look={look} piece={key} />
						</span>
					))}
					{!full && keys.length > 1 && <span className="text-kairo-ink-muted">{`等 ${keys.length} 种`}</span>}
				</span>
			))}
			{goal.slots.length === 0 && <span className="text-kairo-ink-muted">{`等 ${goal.variants.length} 种搭配`}</span>}
			{goal.floorKey && <Badge size="sm">{`地面 ${game.catalog.get(goal.floorKey)?.label ?? ''}`}</Badge>}
		</span>
	)
}

/** Why every piece is there and the combo still doesn't count. */
function apart({ game, plan }: Pick<GoalContext, 'game' | 'plan'>, goal: Goal, { members, spread }: GoalState) {
	switch (game.range?.kind) {
		case 'row': return game.range.gaps ? '都在了，但不在同一排' : '都在了，但没有在同一层连着'
		case 'square':
			if (game.range.hub === 'first' && members.length > 2) {
				return `都在了，但有设施离${game.catalog.get(goal.variants[0]!.keys[0]!)?.label}超过 ${game.range.side - 1} 格`
			}
			return game.range.hub && members.length > 2
				? `都在了，但没有一项周围 ${game.range.side - 1} 格内有另外 ${members.length - 1} 项`
				: `都在了，但散在 ${spread} 格宽的范围里${game.range.stretch ? '，也没有挨着同一座多格建筑' : ''}`
		case 'touch': return '都在了，但没有挨在一起'
	}
	const rects = members.map(index => plan.tiles[index]!)
	const room = plan.zones.find(zone => rects.every(rect => contains(zone, rect)))
	if (!room)
		return '都在了，但不在同一个区域里'
	if (!goal.floorKey)
		return '都在了，但不在同一片相连的地面上'
	const floor = game.catalog.get(goal.floorKey)?.label ?? goal.floorKey
	return onZoneFloor(plan.preset, { ...room, floorKey: goal.floorKey }, rects)
		? `「${room.label}」的地面要换成${floor}`
		: `这里无法连成一片${floor}，室内和阳台分开计算`
}

/** One combo: what it takes, what it gives, and the one step that completes it. */
function GoalCard({ context, index }: { context: GoalContext, index: number }) {
	const { focused, game, look, onArrange, onFocus, onHold, states } = context
	const goal = goalOn(game.goals[index]!, context.plan)
	const state = states[index]!
	const harmful = isHarmful(goal)
	const done = state.kind === 'done'
	const near = !harmful && (state.kind === 'missing' || state.kind === 'scattered')
	const open = focused === index
	const notes = done ? [...new Set(state.found.map(({ combo }) => combo.note))] : [goal.note]
	const several = new Set(game.goals.filter(item => !isHarmful(item)).map(({ rating }) => rating)).size > 1
	return (
		<li
			className={cn(
				'relative rounded-[6px] border bg-kairo-paper transition-colors',
				open
					? 'border-kairo-sky bg-kairo-sky-soft/50'
					: `
						border-kairo-border-hairline
						hover:border-kairo-border-accent
					`,
			)}
		>
			<button
				className="
					flex w-full cursor-pointer flex-col gap-1.5 px-2.5 py-2 text-left
					focus-visible:outline-2 focus-visible:outline-offset-2
				"
				aria-label={goalName(game, goal)}
				aria-pressed={open}
				onClick={() => onFocus(open ? undefined : index)}
				type="button"
			>
				<span className={cn('flex min-h-6 w-full flex-wrap items-center gap-1.5', !harmful && 'pr-14', done && state.found.length > 1 && 'pr-20')}>
					{goal.name ? <span className="font-pixel text-xs text-kairo-ink">{goal.name}</span> : <Recipe full={open} game={game} goal={goal} look={look} />}
					{(harmful || several) && <Badge size="sm" variant={RATING_BADGE[goal.rating]}>{game.ratingLabels[goal.rating]}</Badge>}
				</span>
				{goal.name && <Recipe full={open} game={game} goal={goal} look={look} />}
				{goal.bonus && <span className={cn('text-xs text-kairo-ink-muted', !open && 'line-clamp-2')}>{goal.bonus}</span>}
				{open && notes.map(note => note && <span className="text-xs text-kairo-ink-muted" key={note}>{note}</span>)}
			</button>
			{near && (
				<div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 px-2.5 pb-2 text-xs text-kairo-amber-deep">
					{state.kind === 'missing'
						? (
								<>
									还差
									{state.missing.slice(0, open ? undefined : 2).map((key, n) => (
										<span className="inline-flex items-center gap-1.5" key={key}>
											{n > 0 && '或'}
											<button
												className="
													cursor-pointer underline decoration-dotted underline-offset-4
													focus-visible:outline-2 focus-visible:outline-offset-2
												"
												onClick={() => onHold(key)}
												title="自己放"
												type="button"
											>
												{game.catalog.get(key)?.label}
											</button>
										</span>
									))}
									{!open && state.missing.length > 2 && `等 ${state.missing.length} 种`}
								</>
							)
						: apart(context, goal, state)}
				</div>
			)}
			{done && !harmful && <Badge className="pointer-events-none absolute top-2 right-2" size="sm" variant="emerald">{state.found.length > 1 ? `已成立 ×${state.found.length}` : '已成立'}</Badge>}
			{!harmful && !done && (
				<Button
					className="absolute top-1.5 right-1.5"
					onClick={() => onArrange(index)}
					size="xs"
					variant={near ? 'primary' : 'outline'}
				>
					{state.kind === 'missing' ? '补上' : state.kind === 'scattered' ? '挪近' : '放入'}
				</Button>
			)}
		</li>
	)
}

function useMore(limit: number) {
	const [all, setAll] = useState(false)
	return {
		more: (count: number) => !all && count > limit && (
			<Button className="w-full" onClick={() => setAll(true)} size="sm" variant="ghost">{`还有 ${count - limit} 组`}</Button>
		),
		shown: <T,>(items: T[]) => all ? items : items.slice(0, limit),
	}
}

/** Every combo the game has, to pick what to aim for. */
export function GoalList(context: GoalContext & {
	/** Goals listed ahead of the others, because the player came for them. */
	first: ReadonlySet<number>
}) {
	const { first, game } = context
	const [query, setQuery] = useState('')
	const match = catalogSearch(query.trim().toLowerCase())
	const found = game.goals.map(goal => goalOn(goal, context.plan)).flatMap(({ bonus, name, variants }, index) =>
		!query.trim() || match([name, bonus, ...new Set(variants.flatMap(({ keys }) => keys.map(key => game.catalog.get(key)?.label)))]) ? [index] : []).toSorted((a, b) => Number(first.has(b)) - Number(first.has(a)))
	return (
		<div className="flex flex-col gap-2">
			{game.range && (
				<p className="text-xs text-kairo-ink-muted">
					{game.range.text}
					{/^https?:/.test(game.range.source)
						? (
								<a className="ml-1 inline-flex items-center gap-0.5 underline underline-offset-2" href={game.range.source} rel="noopener noreferrer" target="_blank">
									依据
									<PixelArrowUpRightIcon className="size-3" />
								</a>
							)
						: `依据：${game.range.source.split('：')[0]}`}
				</p>
			)}
			<Input aria-label="搜索组合" data-search="" onChange={event => setQuery(event.target.value)} placeholder="搜组合或设施" type="search" value={query} />
			{found.length === 0 && <p className="py-4 text-center text-xs text-kairo-ink-muted" role="status">没有匹配的组合</p>}
			<ul className="flex flex-col gap-1.5">
				{found.map(index => <GoalCard context={context} index={index} key={index} />)}
			</ul>
		</div>
	)
}

function Section({ children, title }: { children: ReactNode, title: string }) {
	return (
		<section className="flex flex-col gap-1.5">
			<h3 className="font-pixel text-xs text-kairo-ink-muted">{title}</h3>
			{children}
		</section>
	)
}

function Figure({ label, value }: { label: string, value: string }) {
	return (
		<div className="flex flex-col gap-0.5">
			<dt className="text-xs text-kairo-ink-muted">{label}</dt>
			<dd className="font-pixel text-lg/tight text-kairo-ink">{value}</dd>
		</div>
	)
}

/** The results in one line, for screens with no room to list them. */
export function Summary({ cost, game, plan, states }: { cost: string } & Pick<GoalContext, 'game' | 'plan' | 'states'>) {
	const count = (...kinds: GoalState['kind'][]) => states.filter(({ kind }, i) => kinds.includes(kind) && !isHarmful(game.goals[i]!)).length
	const near = count('missing', 'scattered')
	return (
		<span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-kairo-ink">
			{states.length > 0 && <Badge size="sm" variant="emerald">{`已成立 ${count('done')} 组`}</Badge>}
			{near > 0 && <Badge size="sm" variant="amber">{`差一步 ${near} 组`}</Badge>}
			<span className="text-kairo-ink-muted">
				{[`${plan.tiles.length} ${unitOf(game, plan)}`, cost].filter(Boolean).join(' · ')}
			</span>
		</span>
	)
}

/** What the board adds up to: combos that count, the ones a step away, and the bill. */
export function Results(context: GoalContext & {
	cost: string
	/** Shows only the combos one piece belongs to. */
	only?: string | undefined
}) {
	const { game, look, only, plan, states } = context
	const nears = useMore(4)
	const rest = useMore(8)
	const pieces = piecesOn(game, plan)
	const indexes = states.flatMap((_, index) => !only || goalOn(game.goals[index]!, plan).variants.some(({ keys }) => keys.includes(only)) ? [index] : [])
	const pick = (test: (goal: Goal, state: GoalState) => boolean) => indexes.filter(index => test(game.goals[index]!, states[index]!))
	const done = pick((goal, { kind }) => kind === 'done' && !isHarmful(goal))
	const harm = pick((goal, { kind }) => kind === 'done' && isHarmful(goal))
	const near = pick((goal, { kind }) => (kind === 'missing' || kind === 'scattered') && !isHarmful(goal))
		.toSorted((a, b) => Number(states[b]!.kind === 'scattered') - Number(states[a]!.kind === 'scattered') || states[b]!.members.length - states[a]!.members.length)
	const others = only ? pick((goal, { kind }) => kind === 'open' || (kind !== 'done' && isHarmful(goal))) : []
	const list = (items: number[]) => <ul className="flex flex-col gap-1.5">{items.map(index => <GoalCard context={context} index={index} key={index} />)}</ul>
	const counts = Map.groupBy(plan.tiles, tile => tile.key)

	return (
		<div className="flex flex-col gap-4">
			{only
				? <h2 className="font-pixel text-sm text-kairo-ink">{`${pieces.get(only)?.label}的组合`}</h2>
				: (
						<dl className="flex flex-wrap gap-x-6 gap-y-2">
							{states.length > 0 && <Figure label="已成立" value={`${done.length} 组`} />}
							<Figure label="已摆放" value={`${plan.tiles.length} ${unitOf(game, plan)}`} />
							{game.price && context.cost && <Figure label={game.price.label} value={context.cost} />}
						</dl>
					)}
			{near.length > 0 && (
				<Section title={`差一步 · ${near.length}`}>
					{list(nears.shown(near))}
					{nears.more(near.length)}
				</Section>
			)}
			{harm.length > 0 && <Section title={`在拖后腿 · ${harm.length}`}>{list(harm)}</Section>}
			{done.length > 0 && <Section title={`已成立 · ${done.length}`}>{list(done)}</Section>}
			{others.length > 0 && (
				<Section title={`还能搭 · ${others.length}`}>
					{list(rest.shown(others))}
					{rest.more(others.length)}
				</Section>
			)}
			{only && indexes.length === 0 && <p className="text-xs text-kairo-ink-muted">它不参与任何组合。</p>}
			{states.length === 0 && counts.size > 0 && (
				<Section title="清单">
					<ul className="flex flex-col divide-y divide-kairo-border-hairline">
						{[...counts].toSorted(([, a], [, b]) => b.length - a.length).map(([key, tiles]) => (
							<li className="flex items-center gap-2 py-1.5 text-xs text-kairo-ink" key={key}>
								{look === 'image' && pieces.get(key)?.image && <img alt="" className="size-6 shrink-0 object-contain" loading="lazy" src={pieces.get(key)!.image!.src} />}
								<span className="grow wrap-anywhere">{pieces.get(key)?.label ?? key}</span>
								<span className="font-pixel tabular-nums">{`×${tiles.length}`}</span>
							</li>
						))}
					</ul>
				</Section>
			)}
		</div>
	)
}
