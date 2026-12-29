import type { ReactNode } from 'react'

import type { Mode, Selection } from '@/components/layout-stage'
import type { Look } from '@/lib/layout-drafts'
import type { PlannerGame } from '@/lib/layout-game'
import type { PlannerPlan, Tile } from '@/lib/layout-plan'

import { onZoneFloor } from '@kairopedia/schema/grid'
import { Button, cn, Input, PixelArrowUpRightIcon, PixelTrashIcon } from '@kairopedia/ui'

import { PlannerSelect } from '@/components/layout-maps'
import { canTurn, goalName, groundsFor, inHand, isCastle, piecesOn } from '@/lib/layout-game'
import { toolName } from '@/lib/layout-terrain'
import { categoryColor, orientationMark } from '@/lib/layout-view'
import { formatNumber } from '@/lib/site'

const NO_FLOOR = 'none'

function Row({ actions, children }: { actions?: ReactNode, children: ReactNode }) {
	return (
		<>
			<div className="flex min-w-0 grow items-center gap-2.5">{children}</div>
			{actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
		</>
	)
}

function Text({ note, title, tone }: { note?: ReactNode, title: ReactNode, tone?: string }) {
	return (
		<span className="min-w-0">
			<span className="block truncate font-pixel text-xs/snug text-kairo-ink">{title}</span>
			{note && <span className={cn('line-clamp-2 text-[11px]/tight text-kairo-ink-muted', tone)}>{note}</span>}
		</span>
	)
}

function guide(game: PlannerGame, mode: Mode): [title: string, note: string] {
	switch (mode.kind) {
		case 'extend': return ['扩建轨道 / 区域', '从轨道或区域里往外拖，避开黄色出入口']
		case 'floors': return ['查看地板', '设施先藏起来了，空白格是甲板']
		case 'terrain': return [toolName(mode.tool), mode.tool === 'raise' || mode.tool === 'lower' ? '点一格' : '点一格，或拖出一块']
	}
	const goal = mode.kind === 'zone' && mode.inside?.goal
	return ['画区域', goal ? `拖出一块，「${goalName(game, goal)}」会放进去` : '在图上拖出一块']
}

interface InspectorProps {
	/** Shown while nothing is chosen. */
	children: ReactNode
	floors?: Map<number, string> | undefined
	game: PlannerGame
	look: Look
	mode: Mode
	onDone: () => void
	onOpenArea: (id: string) => void
	onRemove: () => void
	onTurn: () => void
	onZone: (patch: { floorKey?: string | undefined, label?: string }) => void
	plan: PlannerPlan
	selection?: Selection | undefined
	/** Why the chosen piece can't stay where it is. */
	trouble?: string | undefined
	/** What the chosen piece loses by standing where it is. */
	warning?: string | undefined
}

/** What the player has in hand or has picked on the board, and what can be done with it. */
export function Inspector({ children, floors, game, look, mode, onDone, onOpenArea, onRemove, onTurn, onZone, plan, selection, trouble, warning }: InspectorProps) {
	const { grid, preset, tiles, zones } = plan
	const done = <Button onClick={onDone} size="sm" title="Esc" variant="outline">完成</Button>

	if (mode.kind !== 'place' && mode.kind !== 'select') {
		const [title, note] = guide(game, mode)
		return <Row actions={done}><Text note={note} title={title} /></Row>
	}

	const tile: Partial<Tile> & Pick<Tile, 'direction' | 'key' | 'plot'> | undefined = mode.kind === 'place'
		? inHand(game, plan, mode)
		: selection?.kind === 'tile' ? tiles[selection.index] : undefined
	if (tile) {
		const piece = piecesOn(game, plan).get(tile.key)
		const grounds = groundsFor(plan, tile.key)
		const facts = [
			tile.plot ? `占地 ${tile.w}×${tile.h}，黄色是出入口` : piece && piece.w * piece.h > 1 && `占地 ${tile.w}×${tile.h}`,
			piece?.price !== undefined && (isCastle(game, tile.key) ? '首座 500 两，之后每座 3,000 两' : `${game.price?.label} ${formatNumber(piece.price)} ${game.price?.unit}`.trim()),
			grounds.length > 0 && `可放在${grounds.join('、')}`,
			tile.x !== undefined && tile.y !== undefined && floors?.get(tile.y * grid.w + tile.x),
		].filter(Boolean).join(' · ')
		return (
			<Row
				actions={(
					<>
						{canTurn(game, plan, tile.key, mode.kind === 'select' && selection?.kind === 'tile' ? tiles[selection.index] : undefined) && (
							<Button onClick={onTurn} size="sm" title="R" variant="outline">
								{tile.variant !== undefined ? `切换 ${tile.variant + 1}/${piece?.cycle?.length}` : tile.direction === undefined ? '旋转' : `朝向 ${orientationMark(tile)}`}
							</Button>
						)}
						{mode.kind === 'place'
							? done
							: (
									<>
										{piece?.href && (
											<Button
												className="max-sm:hidden"
												render={<a href={piece.href} rel="noopener" target="_blank" />}
												size="sm"
												variant="ghost"
											>
												词条
												<PixelArrowUpRightIcon className="size-3" />
											</Button>
										)}
										<Button aria-label="删除" onClick={onRemove} size="icon-sm" title="删除（Delete）" variant="outline"><PixelTrashIcon className="size-3.5" /></Button>
									</>
								)}
					</>
				)}
			>
				{look === 'image' && piece?.image
					? (
							<span className="grid size-9 shrink-0 place-items-center">
								<img
									className="
										max-h-9 max-w-9 object-contain
										[@media(min-resolution:2dppx)]:pixel-art
									"
									alt=""
									src={piece.image.src}
								/>
							</span>
						)
					: <span className="size-4 shrink-0 rounded-[3px] inset-ring inset-ring-kairo-ink/15" style={{ backgroundColor: categoryColor(piece?.category) }} />}
				<Text note={trouble ?? warning ?? facts} title={piece?.label ?? tile.key} tone={trouble ? 'text-kairo-rose-deep' : warning ? 'text-kairo-amber-deep' : undefined} />
			</Row>
		)
	}

	if (selection?.kind === 'zone' && zones[selection.index]) {
		const zone = zones[selection.index]!
		return (
			<Row
				actions={(
					<>
						<span className="
							text-xs text-kairo-ink-muted tabular-nums
							max-sm:hidden
						"
						>
							{`${zone.w}×${zone.h} 格`}
						</span>
						<Button aria-label="删除区域" onClick={onRemove} size="icon-sm" title="删除（Delete）" variant="outline"><PixelTrashIcon className="size-3.5" /></Button>
					</>
				)}
			>
				<Input
					className="
						h-8 min-w-0 flex-1
						sm:max-w-44
					"
					aria-label="区域名称"
					maxLength={20}
					onChange={event => onZone({ label: event.target.value })}
					value={zone.label}
				/>
				{game.floorKeys.length > 0 && (
					<PlannerSelect
						items={[
							{ label: '地面未定', value: NO_FLOOR },
							...game.floorKeys.filter(floorKey => onZoneFloor(plan.preset, { ...zone, floorKey }, []))
								.map(key => ({ label: game.catalog.get(key)?.label ?? key, value: key })),
						]}
						className="w-32 shrink-0"
						label="区域地面"
						onChange={floorKey => onZone({ floorKey: floorKey === NO_FLOOR ? undefined : floorKey })}
						value={zone.floorKey ?? NO_FLOOR}
					/>
				)}
			</Row>
		)
	}

	const area = selection?.kind === 'area' && preset?.areas?.find(({ id }) => id === selection.id)
	if (area) {
		const { id, label, requires = [] } = area
		const waiting = requires.length > 0 && !requires.some(other => plan.open?.includes(other))
		return (
			<Row actions={<Button disabled={waiting} onClick={() => onOpenArea(id)} size="sm" variant="outline">开放这块地</Button>}>
				<Text note={waiting && `先开${preset!.areas!.filter(other => requires.includes(other.id)).map(other => other.label).join('或')}`} title={`${label} · 未开放`} />
			</Row>
		)
	}
	return children
}
