import type { Preset, StationSection } from '@kairopedia/schema/grid'

import { stationLimits, stationSections } from '@kairopedia/schema/grid'

const selectStyle = 'rounded-md border border-kairo-border-hairline bg-kairo-paper px-2 py-1 text-kairo-ink'

export function StationControls({ preset, sections = stationSections(preset), update }: {
	preset: Preset
	sections?: StationSection[]
	update: (sections: StationSection[]) => void
}) {
	const limits = stationLimits(preset)
	const ground = preset.layer!.endsWith('-1f')
	return (
		<details className="text-sm text-kairo-ink-muted" open>
			<summary className="cursor-pointer">{`站区设置 · ${sections.length} 区 · 每次扩建 4 格`}</summary>
			{sections.map((s, i) => {
				const change = (patch: Partial<StationSection>) => update(sections.with(i, { ...s, ...patch }))
				return (
					<div className="mt-2 flex flex-wrap items-center gap-2" key={`section-${i + 1}`}>
						<label className="flex items-center gap-2">
							{`第 ${i + 1} 区`}
							<select className={selectStyle} disabled={ground && !i} onChange={e => change({ kind: e.target.value as StationSection['kind'] })} value={s.kind}>
								<option value="F">楼面</option>
								<option value="U">站台 · 轨道在上</option>
								{(!ground || i !== (preset.h - 1) / 5 - 1) && <option value="D">站台 · 轨道在下</option>}
							</select>
						</label>
						{(['left', 'right'] as const).map(side => (
							<label className="flex items-center gap-1" key={side}>
								{side === 'left' ? '左扩' : '右扩'}
								<select className={selectStyle} onChange={e => change({ [side]: Number(e.target.value) })} value={s[side]}>
									{Array.from({ length: limits[side] + 1 }, (_, n) => <option key={n} value={n}>{`${n} 次`}</option>)}
								</select>
							</label>
						))}
						<span>{`宽 ${(s.left + s.right + 1) * 4} 格`}</span>
					</div>
				)
			})}
		</details>
	)
}
