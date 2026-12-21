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
