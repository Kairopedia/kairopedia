import type { Preset } from '@kairopedia/schema/grid'

// Astro would otherwise serialize tens of thousands of individual blocked cells per station page.
type Run = [start: number, length: number, label: string]

function runs(cells: Preset['blocked'], width: number) {
	const result: Run[] = []
	for (const { label, x, y } of cells) {
		const index = y * width + x
		const last = result.at(-1)
		if (last && last[2] === label && last[0] + last[1] === index) {
			last[1]++
		}
		else {
			result.push([index, 1, label])
		}
	}
	return result
}

export function packPreset({ blocked, marks, ...preset }: Preset) {
	return { ...preset, blocked: runs(blocked, preset.w), ...(marks && { marks: runs(marks, preset.w) }) }
}

export function unpackPreset({ blocked, marks, ...preset }: ReturnType<typeof packPreset>): Preset {
	const expand = (rows: Run[]) => rows.flatMap(([start, length, label]) => Array.from({ length }, (_, i) => ({
		label,
		x: (start + i) % preset.w,
		y: Math.floor((start + i) / preset.w),
	})))
	return { ...preset, blocked: expand(blocked), ...(marks && { marks: expand(marks) }) }
}

export interface PlannerMap {
	id: string
	label: string
	stages: { label: string, preset: Preset }[]
}

/** Presets on one layer are the same map or floor at different stages. The words their labels share name it. */
export function plannerMaps(presets: Preset[]): PlannerMap[] {
	const groups = [...Map.groupBy(presets, preset => preset.layer ?? '')].map(([id, group]) => {
		const labels = group.map(preset => preset.label.split(' · '))
		return { group, id, labels, shared: labels[0]!.filter(word => labels.every(label => label.includes(word))) }
	})
	// A ship's top deck exists at one length only, so the length looks like part of its name there.
	const stages = new Set(groups.flatMap(({ group, labels, shared }) => group.length > 1 ? labels.flat().filter(word => !shared.includes(word)) : []))
	return groups.flatMap(({ group, id, labels, shared }) => {
		const name = shared.filter(word => !stages.has(word))
		// Rooms without a layer have nothing in common, so each one is a map of its own.
		if (name.length === 0 && groups.length > 1) {
			return group.map(preset => ({ id: preset.id, label: preset.label, stages: [{ label: '', preset }] }))
		}
		return [{
			id,
			label: name.join(' · '),
			stages: group.map((preset, i) => ({ label: labels[i]!.filter(word => !name.includes(word)).join(' · '), preset })),
		}]
	})
}

/** The same stage on another map, so both decks of a ship stay the same length. */
export function sameStage(map: PlannerMap, label: string) {
	// A clothier's floor number and its alternative layouts are independent.
	return (map.id.startsWith('shop-') ? map.stages[0]! : map.stages.find(stage => stage.label === label) ?? map.stages[0]!).preset
}
