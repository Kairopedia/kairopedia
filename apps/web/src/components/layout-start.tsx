import type { ReactNode } from 'react'

import type { Draft, Look } from '@/lib/layout-drafts'
import type { PlannerGame } from '@/lib/layout-game'
import type { PlannerPlan } from '@/lib/layout-plan'

import { ACCENT_STYLE, Badge, Button, Card, cn, PixelArrowUpRightIcon, PixelTrashIcon } from '@kairopedia/ui'
import { useMemo, useState } from 'react'

import { BoardPreview } from '@/components/layout-board'
import { MapPicker, PlannerSelect } from '@/components/layout-maps'
import { freshPlan, goalStates, isHarmful, piecesOn, titleOf, unitOf } from '@/lib/layout-game'
import { decodePlan } from '@/lib/layout-plan'
import { visibleTerrain } from '@/lib/layout-terrain'
import { groundLegend } from '@/lib/layout-view'
import { formatDate } from '@/lib/site'

function Snapshot({ game, look, plan }: { game: PlannerGame, look: Look, plan: PlannerPlan }) {
	const terrain = useMemo(() => visibleTerrain(plan), [plan])
	const legend = useMemo(() => groundLegend(terrain, true), [terrain])
	return <BoardPreview board={plan} grid={plan.grid} legend={legend} look={look} pieces={piecesOn(game, plan)} terrain={terrain} />
}

/** How much a plan holds, over all its floors. */
function describe(game: PlannerGame, plan: PlannerPlan) {
	const boards = [plan, ...plan.layers ?? []]
	const count = boards.reduce((sum, board) => sum + board.tiles.length, 0)
	const done = boards.reduce((sum, board) => sum + goalStates(game, board).filter(({ kind }, i) => kind === 'done' && !isHarmful(game.goals[i]!)).length, 0)
	return [`${count} ${unitOf(game, plan)}`, done > 0 && `已成立 ${done} 组`].filter(Boolean).join(' · ')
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

interface StartProps {
	drafts: Draft[]
	game: PlannerGame
	look: Look
	/** Something the player should know first, such as a link that could not be read. */
	notice?: ReactNode
	onOpen: (plan: PlannerPlan, draft?: Draft) => void
	onRemove: (draft: Draft) => void
}

/** Where to begin: the last plan, a map at the player's own stage, or a layout to adapt. */
export function StartScreen({ drafts, game, look, notice, onOpen, onRemove }: StartProps) {
	const primary = ACCENT_STYLE[game.accent].buttonVariant
	const saved = useMemo(() => drafts.flatMap((draft) => {
		const plan = decodePlan(draft.plan, game.presets, game.anchor)
		return plan ? [{ draft, plan }] : []
	}), [drafts, game])
	const [last, ...older] = saved
	const [referenceId, setReferenceId] = useState(0)
	const reference = game.references[referenceId]
	const adaptable = !!reference || game.links.length > 0
	// A game whose example uses one of its maps opens on that map. The others start with the first one.
	const [ground, setGround] = useState(() => {
		const preset = game.references[0]?.plan.preset ?? game.presets[0]
		return freshPlan(game, preset ?? { h: 12, w: 16 }, preset)
	})

	return (
		<div className="flex flex-col gap-5 py-4">
			{notice}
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
							<Button onClick={() => onOpen(last.plan, last.draft)} variant={primary}>继续</Button>
							<Button aria-label="删除这份布局" onClick={() => onRemove(last.draft)} size="icon" title="删除" variant="ghost"><PixelTrashIcon className="size-4" /></Button>
						</div>
					</StartCard>
				)}
				<StartCard picture={<Snapshot game={game} look={look} plan={ground} />} title="从我的进度开始">
					<MapPicker game={game} grid={ground.grid} onChange={(grid, preset) => setGround(freshPlan(game, grid, preset))} preset={ground.preset} />
					<div className="mt-auto">
						<Button onClick={() => onOpen(ground)} variant={last ? 'outline' : primary}>空地开始</Button>
					</div>
				</StartCard>
				{adaptable && (
					<StartCard
						picture={reference && <Snapshot game={game} look={look} plan={reference.plan} />}
						title="从参考布局改"
					>
						{reference && (
							<div className="text-sm text-kairo-ink">
								{game.references.length > 1
									? (
											<PlannerSelect
												items={game.references.map((item, i) => ({ label: item.title, value: String(i) }))}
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
							{reference && <Button onClick={() => onOpen(reference.plan)} variant="outline">用这份改</Button>}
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
