import type { StationSection } from '@kairopedia/schema/grid'
import type { ReactNode } from 'react'

import type { Mode } from '@/components/layout-stage'
import type { PlannerGame } from '@/lib/layout-game'
import type { PlannerPlan } from '@/lib/layout-plan'

import { astroAutomatic, isStation } from '@kairopedia/schema/grid'
import { ACCENT_STYLE, Button, Checkbox } from '@kairopedia/ui'

import { StationControls } from '@/components/station-controls'
import { usesZones } from '@/lib/layout-game'
import { terrainTools, toolName } from '@/lib/layout-terrain'

function Block({ children, title }: { children: ReactNode, title: string }) {
	return (
		<section className="flex flex-col gap-2">
			<h3 className="font-pixel text-xs text-kairo-ink">{title}</h3>
			{children}
		</section>
	)
}

function Areas({ onOpen, plan }: { onOpen: (open: string[]) => void, plan: PlannerPlan }) {
	const areas = plan.preset!.areas!
	const open = plan.open ?? []
	return (
		<Block title={`扩建地块 · 已开放 ${open.length}/${areas.length}`}>
			<div className="flex flex-wrap gap-2">
				<Button onClick={() => onOpen(areas.map(area => area.id))} size="sm" variant="outline">全部开放</Button>
				<Button onClick={() => onOpen([])} size="sm" variant="outline">恢复初始范围</Button>
			</div>
			<details className="text-xs text-kairo-ink-muted">
				<summary className="cursor-pointer">逐块选择，也可以直接点地图上的灰色地块</summary>
				<ul className="mt-2 flex max-h-48 flex-col gap-1.5 overflow-y-auto">
					{areas.map(({ id, label, requires = [] }) => {
						const checked = open.includes(id)
						const automatic = plan.preset!.id === 'planet' && astroAutomatic.has(id)
						const waiting = requires.length > 0 && !requires.some(other => open.includes(other))
						return (
							<li key={id}>
								<label className="
									flex items-center gap-2 text-kairo-ink
									has-disabled:opacity-60
								"
								>
									<Checkbox checked={checked} disabled={automatic || waiting} onCheckedChange={on => onOpen(on ? [...open, id] : open.filter(item => item !== id))} />
									<span>
										{label}
										{automatic
											? '，连通后自动开放'
											: waiting && `，先开${areas.filter(area => requires.includes(area.id)).map(area => area.label).join('或')}`}
									</span>
								</label>
							</li>
						)
					})}
				</ul>
			</details>
		</Block>
	)
}

interface GroundProps {
	game: PlannerGame
	mode: Mode
	onMode: (mode: Mode) => void
	onObstacles: () => void
	onOpen: (open: string[]) => void
	onReset: () => void
	onSections: (sections: StationSection[]) => void
	plan: PlannerPlan
}

/** Everything about the land itself: what is open, how it is shaped, and which rooms are marked on it. */
export function GroundPanel({ game, mode, onMode, onObstacles, onOpen, onReset, onSections, plan }: GroundProps) {
	const { obstacles, preset, sections, terrain } = plan
	const active = ACCENT_STYLE[game.accent].buttonVariant
	const tools = terrainTools(plan)
	const park = preset?.layer === 'park'
	const cave = preset?.id.startsWith('cave-')
	// A shaft dug from the floor above stays until it is filled in up there.
	const linked = cave && Object.values(terrain ?? {}).some(code => [98, 99, 100].includes(code))
	const tool = (next: Mode, on: boolean, label: string) => (
		<Button aria-pressed={on} key={label} onClick={() => onMode(on ? { kind: 'select' } : next)} size="sm" variant={on ? active : 'outline'}>{label}</Button>
	)
	return (
		<div className="flex flex-col gap-5">
			{usesZones(game, plan) && (
				<Block title="区域">
					<div>{tool({ kind: 'zone' }, mode.kind === 'zone', '画区域')}</div>
				</Block>
			)}
			{preset?.areas && <Areas onOpen={onOpen} plan={plan} />}
			{preset && isStation(preset) && (
				<Block title="站区，每次扩建 4 格">
					<StationControls preset={preset} sections={sections} update={onSections} />
				</Block>
			)}
			{(tools.length > 0 || preset?.obstacle || terrain) && (
				<Block title="地形">
					<div className="flex flex-wrap gap-2">
						{park && tool({ kind: 'extend' }, mode.kind === 'extend', '扩建轨道 / 区域')}
						{tools.map(name => tool(
							{ kind: 'terrain', tool: name },
							mode.kind === 'terrain' && mode.tool === name,
							toolName(name),
						))}
					</div>
					<div className="flex flex-wrap gap-2">
						{preset?.obstacle && (
							<Button disabled={!!preset.obstacle.locked} onClick={onObstacles} size="sm" variant="outline">
								{`${obstacles || preset.obstacle.locked ? '清除' : '恢复'}${preset.obstacle.label}`}
							</Button>
						)}
						{terrain && <Button disabled={!!linked} onClick={onReset} size="sm" variant="outline">恢复原地形</Button>}
					</div>
					{linked && <p className="text-xs text-kairo-ink-muted">要恢复原地形，先到挑空的上一层用「复原」解除连接。</p>}
				</Block>
			)}
			{game.rules?.floorChange && preset && (
				<Block title="地板">
					<div>{tool({ kind: 'floors' }, mode.kind === 'floors', '查看地板')}</div>
				</Block>
			)}
		</div>
	)
}
