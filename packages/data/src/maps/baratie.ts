import type { Game } from '@kairopedia/schema'

const keys = (ids: number[]) => ids.map(id => `facility:chip-${id}`)
const range = (first: number, last: number) => Array.from({ length: last - first + 1 }, (_, i) => first + i)

// Switch v3 ChipModel.txt columns 17 and 44, restricted to the restaurant catalog.
export const restaurantRules: Game['layoutRules'] = {
	keepLast: keys([1000, 1002, 1007, ...range(1010, 1014), ...range(1016, 1021), 1023, 1121, 1180]),
	rotate: keys([
		1004,
		1005,
		...range(1007, 1010),
		1015,
		...range(1094, 1096),
		...range(1098, 1115),
		1178,
		1179,
		...range(1181, 1213),
		...range(2000, 2012),
		...range(11000, 11011),
		...range(12000, 12011),
	]),
}

// Event 228 removes all 33 single-cell objects and one 4×4 wreck together.
const debris = new Map([
	[52, [67, 69, 71, 72, 73, 74]],
	[55, [64, 65, 69, 70, 72]],
	[56, [65, 68, 69, 73]],
	[57, [66, 73]],
	[59, range(64, 67)],
	[60, range(64, 67)],
	[61, range(64, 67)],
	[62, range(64, 67)],
	[63, [56]],
	[64, [56]],
	[66, [60, 62, 63]],
	[67, [60, 62, 63, 64]],
	[68, [74, 75]],
	[70, [59, 60, 61, 64, 65]],
])

export function restaurantDebris({ h, w }: { h: number, w: number }) {
	const label = '残骸'
	return {
		marks: [...debris].flatMap(([y, cols]) => cols.map(x => ({ label, x: x + w - 77, y: y + h - 71 }))),
		obstacle: { label },
	}
}
