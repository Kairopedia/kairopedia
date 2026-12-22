import type { Preset, StationSection } from '@kairopedia/schema/grid'

import { stationLimits, stationSections } from '@kairopedia/schema/grid'

import { PlannerSelect } from '@/components/layout-maps'

export function StationControls({ preset, sections = stationSections(preset), update }: {
	preset: Preset
	sections?: StationSection[] | undefined
	update: (sections: StationSection[]) => void
}) {
	const limits = stationLimits(preset)
	const ground = preset.layer!.endsWith('-1f')
	return (
		<ul className="flex flex-col gap-3">
			{sections.map((section, i) => {
				const change = (patch: Partial<StationSection>) => update(sections.with(i, { ...section, ...patch }))
				const name = `第 ${i + 1} 区`
				return (
					<li className="flex flex-col gap-1.5" key={name}>
						<PlannerSelect
							items={[
								{ label: '楼面', value: 'F' as const },
								{ label: '站台 · 轨道在上', value: 'U' as const },
								...(!ground || i !== (preset.h - 1) / 5 - 1 ? [{ label: '站台 · 轨道在下', value: 'D' as const }] : []),
							]}
							disabled={ground && !i}
							heading={name}
							onChange={kind => change({ kind })}
							value={section.kind}
						/>
						<div className="grid grid-cols-2 gap-2">
							{(['left', 'right'] as const).map(side => (
								<PlannerSelect
									heading={side === 'left' ? '左扩' : '右扩'}
									items={Array.from({ length: limits[side] + 1 }, (_, n) => ({ label: `${n} 次`, value: String(n) }))}
									key={side}
									label={`${name}${side === 'left' ? '左扩' : '右扩'}`}
									onChange={value => change({ [side]: Number(value) })}
									value={String(section[side])}
								/>
							))}
						</div>
					</li>
				)
			})}
		</ul>
	)
}
