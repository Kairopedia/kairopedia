import type { ReactNode } from 'react'

import type { Draft, Look } from '@/lib/layout-drafts'
import type { PlannerGame, Target } from '@/lib/layout-game'
import type { PlannerPlan } from '@/lib/layout-plan'

import { ACCENT_STYLE, Badge, Button, Card, cn, PixelArrowUpRightIcon, PixelTrashIcon } from '@kairopedia/ui'
import { useMemo, useState } from 'react'

import { BoardPreview } from '@/components/layout-board'
import { Recipe } from '@/components/layout-goals'
import { MapPicker, PlannerSelect } from '@/components/layout-maps'
import { conflictsOn, firstPlan, floorsOf, freshPlan, goalStates, hasRoom, isHarmful, pieceCounts, piecesOn, titleOf, unitOf } from '@/lib/layout-game'
import { decodePlan } from '@/lib/layout-plan'
import { visibleTerrain } from '@/lib/layout-terrain'
import { groundLegend } from '@/lib/layout-view'
import { formatDate } from '@/lib/site'

function Snapshot({ game, look, plan }: { game: PlannerGame, look: Look, plan: PlannerPlan }) {
	const terrain = useMemo(() => {
		const conflicts = conflictsOn(game, plan)
		return visibleTerrain({ ...plan, tiles: plan.tiles.filter(tile => !conflicts.has(tile)) })
	}, [game, plan])
	const legend = useMemo(() => groundLegend(terrain, true), [terrain])
	return <BoardPreview board={plan} grid={plan.grid} legend={legend} look={look} pieces={piecesOn(game, plan)} terrain={terrain} />
}

/** How much a plan holds, over all its floors. */
function describe(game: PlannerGame, plan: PlannerPlan) {
	const boards = floorsOf(plan)
	const counts = [...pieceCounts(game, boards)].flatMap(([unit, count]) => count ? [`${count} ${unit}`] : [])
	const done = boards.reduce((sum, board) => sum + goalStates(game, board).filter(({ kind }, i) => kind === 'done' && !isHarmful(game.goals[i]!)).length, 0)
	return [counts.join(' · ') || `0 ${unitOf(game, plan)}`, done > 0 && `已成立 ${done} 组`].filter(Boolean).join(' · ')
}

function ago(time: number) {
	const minutes = Math.floor((Date.now() - time) / 60_000)
	if (minutes < 1) {
		return '刚刚'
	}
	if (minutes < 60) {
		return `${minutes} 分钟前`
	}
	return minutes < 60 * 24 ? `${Math.floor(minutes / 60)} 小时前` : formatDate(new Date(time))
}

function StartCard({ children, picture, title }: { children: ReactNode, picture: ReactNode, title: string }) {
	return (
		<Card className="overflow-hidden">
			<div className="h-40 border-b border-kairo-border-hairline bg-kairo-canvas p-2.5">{picture}</div>
			<div className="flex grow flex-col gap-3 p-4">
				<h2 className="font-pixel text-sm text-kairo-ink">{title}</h2>
				{children}
			</div>
		</Card>
	)
}

/** Asks which map the player wants to put this on. The cards below are the answers. */
function TargetHeading({ game, look, onDrop, target }: { game: PlannerGame, look: Look, onDrop: () => void, target: Target }) {
	const goal = 'goal' in target ? target.goal : undefined
	const name = goal ? goal.name : game.catalog.get((target as { key: string }).key)!.label
	return (
		<div className="flex flex-col gap-1.5">
			<div className="flex items-center gap-2">
				<h2 className="font-pixel text-base/snug text-kairo-ink">{name ? `把「${name}」放到哪张图上？` : '把这个组合放到哪张图上？'}</h2>
				<Button className="-my-1 shrink-0" onClick={onDrop} size="sm" variant="ghost">不放了</Button>
			</div>
			{goal && <Recipe game={game} goal={goal} look={look} full />}
			{goal?.bonus && <p className="text-xs text-kairo-ink-muted">{goal.bonus}</p>}
		</div>
	)
}

interface StartProps {
	drafts: Draft[]
	game: PlannerGame
	look: Look
	/** Something the player should know first, such as a link that could not be read. */
	notice?: ReactNode
	onDrop: () => void
	onOpen: (plan: PlannerPlan, draft?: Draft) => void
	onRemove: (draft: Draft) => void
	/** What the player came to put on a map. */
	target?: Target | undefined
}

/** Where to begin: the last plan, a map at the player's own stage, or a layout to adapt. */
export function StartScreen({ drafts, game, look, notice, onDrop, onOpen, onRemove, target }: StartProps) {
	const primary = ACCENT_STYLE[game.accent].buttonVariant
	const saved = useMemo(() => drafts.flatMap((draft) => {
		const plan = decodePlan(draft.plan, game.presets, game.anchor, game)
		return plan ? [{ draft, plan }] : []
	}), [drafts, game])
	const [last, ...older] = saved
	// Many references are small samples, too full to take anything more.
	const references = useMemo(() => target ? game.references.filter(({ plan }) => hasRoom(game, plan, target)) : game.references, [game, target])
	const [referenceId, setReferenceId] = useState(0)
	const reference = references[referenceId]
	const adaptable = !!reference || (!target && game.links.length > 0)
	const [ground, setGround] = useState(() => firstPlan(game, target))
	const verb = target && '放到这里'

	return (
		<div className="flex flex-col gap-5 py-4">
			{notice}
			{target && <TargetHeading game={game} look={look} onDrop={onDrop} target={target} />}
			<div className={cn(`
				grid gap-4
				sm:grid-cols-2
			`, last && adaptable && 'lg:grid-cols-3')}
			>
				{last && (
					<StartCard picture={<Snapshot game={game} look={look} plan={last.plan} />} title="继续上次">
						<p className="text-sm text-kairo-ink">
							{titleOf(game, last.plan)}
							<span className="mt-0.5 block text-xs text-kairo-ink-muted">{`${describe(game, last.plan)} · ${ago(last.draft.savedAt)}`}</span>
						</p>
						<div className="mt-auto flex items-center justify-between gap-2">
							<Button onClick={() => onOpen(last.plan, last.draft)} variant={primary}>{verb ?? '继续'}</Button>
							<Button aria-label="删除这份布局" onClick={() => onRemove(last.draft)} size="icon" title="删除" variant="ghost"><PixelTrashIcon className="size-4" /></Button>
						</div>
					</StartCard>
				)}
				<StartCard picture={<Snapshot game={game} look={look} plan={ground} />} title="从我的进度开始">
					<MapPicker game={game} grid={ground.grid} onChange={(grid, preset) => setGround(freshPlan(game, grid, preset))} preset={ground.preset} />
					<div className="mt-auto">
						<Button onClick={() => onOpen(ground)} variant={last ? 'outline' : primary}>{verb ?? '空地开始'}</Button>
					</div>
				</StartCard>
				{adaptable && (
					<StartCard
						picture={reference && <Snapshot game={game} look={look} plan={reference.plan} />}
						title="从参考布局改"
					>
						{reference && (
							<div className="text-sm text-kairo-ink">
								{references.length > 1
									? (
											<PlannerSelect
												items={references.map((item, i) => ({ label: item.title, value: String(i) }))}
												label="参考布局"
												onChange={value => setReferenceId(Number(value))}
												value={String(referenceId)}
											/>
										)
									: reference.title}
								<p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-kairo-ink-muted">
									{reference.demo && <Badge size="sm" variant="amber">示例，非实机布局</Badge>}
									{`${describe(game, reference.plan)} · ${reference.author}`}
								</p>
							</div>
						)}
						<div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2">
							{reference && <Button onClick={() => onOpen(reference.plan)} variant="outline">{verb ?? '用这份改'}</Button>}
							{game.links.map(link => (
								<a
									className="inline-flex items-center gap-1 text-xs text-kairo-ink underline underline-offset-4"
									href={link.url}
									key={link.url}
									rel="noopener noreferrer"
									target="_blank"
								>
									{`${link.title} · ${link.author}`}
									<PixelArrowUpRightIcon className="size-3" />
								</a>
							))}
						</div>
					</StartCard>
				)}
			</div>
			{game.note && <p className="text-xs text-kairo-ink-muted">{game.note}</p>}
			{older.length > 0 && (
				<section aria-labelledby="planner-drafts">
					<h2 className="mb-2 font-pixel text-sm text-kairo-ink" id="planner-drafts">其他存档</h2>
					<ul className="
						grid gap-2
						sm:grid-cols-2
						lg:grid-cols-3
					"
					>
						{older.map(({ draft, plan }) => (
							<li className="flex items-center gap-3 pixel-window bg-kairo-paper p-2" key={draft.id}>
								<button
									className="
										flex min-w-0 grow cursor-pointer items-center gap-3 text-left
										focus-visible:outline-2 focus-visible:outline-offset-2
									"
									onClick={() => onOpen(plan, draft)}
									type="button"
								>
									<span className="h-12 w-16 shrink-0 bg-kairo-canvas"><Snapshot game={game} look={look} plan={plan} /></span>
									<span className="min-w-0 text-sm text-kairo-ink">
										<span className="block truncate">{titleOf(game, plan)}</span>
										<span className="block text-xs text-kairo-ink-muted">{describe(game, plan)}</span>
										<span className="block text-xs text-kairo-ink-muted">{ago(draft.savedAt)}</span>
									</span>
								</button>
								<Button aria-label={`删除${titleOf(game, plan)}`} onClick={() => onRemove(draft)} size="icon-sm" title="删除" variant="ghost"><PixelTrashIcon className="size-3.5" /></Button>
							</li>
						))}
					</ul>
				</section>
			)}
		</div>
	)
}
