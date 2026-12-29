import type { Preset } from '@kairopedia/schema/grid'

import type { PlannerGame } from '@/lib/layout-game'
import type { Board } from '@/lib/layout-plan'

import { MAX_SIDE } from '@kairopedia/schema/grid'
import { cn, NumberField, NumberFieldDecrement, NumberFieldGroup, NumberFieldIncrement, NumberFieldInput, Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from '@kairopedia/ui'

import { sameStage } from '@/lib/layout-presets'

interface PlannerSelectProps<T extends string> {
	className?: string
	disabled?: boolean
	/** Shown in front of the control. Leave it out where the value speaks for itself. */
	heading?: string
	items: { label: string, value: T }[]
	label?: string
	onChange: (value: T) => void
	value: T
}

export function PlannerSelect<T extends string>({ className, disabled = false, heading, items, label, onChange, value }: PlannerSelectProps<T>) {
	return (
		<div className={cn('flex min-w-0 items-center gap-2', className)}>
			{heading && <span className="shrink-0 font-pixel text-xs text-kairo-ink-muted">{heading}</span>}
			<Select disabled={disabled} items={items} onValueChange={next => onChange(next as T)} value={value}>
				<SelectTrigger aria-label={label ?? heading} className="h-8 min-w-0 px-2.5"><SelectValue /></SelectTrigger>
				<SelectPopup className="max-w-[calc(100vw-2rem)]">
					{items.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
				</SelectPopup>
			</Select>
		</div>
	)
}

const CUSTOM = 'custom'

/** Chooses the ground to plan on: a map, how far it has been expanded, or a blank grid of any size. */
export function MapPicker({ game, grid, onChange, preset }: Pick<Board, 'grid' | 'preset'> & {
	game: PlannerGame
	onChange: (grid: Board['grid'], preset?: Preset) => void
}) {
	const map = game.maps.find(({ stages }) => stages.some(stage => stage.preset.id === preset?.id))
	const stage = map?.stages.find(item => item.preset.id === preset?.id)
	const choose = (next: Preset) => onChange(next, next)
	return (
		<div className="flex flex-col gap-2">
			<PlannerSelect
				items={[
					...game.maps.map(({ id, label }) => ({ label: label || '游戏内地图', value: id })),
					{ label: '自定义大小', value: CUSTOM },
				]}
				onChange={(id) => {
					const next = game.maps.find(item => item.id === id)
					if (next) {
						choose(sameStage(next, stage?.label ?? ''))
					}
					else {
						onChange(grid)
					}
				}}
				heading="地图"
				value={map?.id ?? CUSTOM}
			/>
			{map && map.stages.length > 1 && (
				<PlannerSelect
					onChange={(id) => {
						choose(map.stages.find(item => item.preset.id === id)!.preset)
					}}
					heading="阶段"
					items={map.stages.map(item => ({ label: item.label, value: item.preset.id }))}
					value={preset!.id}
				/>
			)}
			{!map && (
				<div className="flex items-center gap-2">
					{(['w', 'h'] as const).map(side => (
						<NumberField
							onValueCommitted={(value) => {
								if (value !== null && Number.isInteger(value) && value >= 1 && value <= MAX_SIDE) {
									onChange({ ...grid, [side]: value })
								}
							}}
							className="min-w-0 flex-1 flex-row items-center gap-2"
							defaultValue={grid[side]}
							format={{ maximumFractionDigits: 0 }}
							key={`${side}-${grid[side]}`}
							max={MAX_SIDE}
							min={1}
							smallStep={1}
						>
							<span className="shrink-0 font-pixel text-xs text-kairo-ink-muted">{side === 'w' ? '宽' : '高'}</span>
							<NumberFieldGroup className="h-8">
								<NumberFieldDecrement className="w-7" />
								<NumberFieldInput aria-label={side === 'w' ? '宽' : '高'} className="min-w-8 px-1" />
								<NumberFieldIncrement className="w-7" />
							</NumberFieldGroup>
						</NumberField>
					))}
				</div>
			)}
		</div>
	)
}
