import type { Game } from '@kairopedia/schema'

const keys = (ids: number[]) => ids.map(id => `facility:chip-${id}`)
const range = (first: number, last: number) => Array.from({ length: last - first + 1 }, (_, i) => first + i)

function floorChanges(mode: 'always' | 'deckOnly' | 'locked', groups: Record<number, number[]>) {
	return Object.entries(groups).flatMap(([floor, ids]) => keys(ids).map(key => [
		key,
		{ deckOnly: mode === 'deckOnly', id: Number(floor), locked: mode === 'locked' },
	] as const))
}

// Switch v3 ChipModel.txt: column 46 takes precedence over 49 (1120/1121),
// grouped by target floor (52). Rotation and last-item protection use 17 and 44.
export const restaurantRules: Game['layoutRules'] = {
	floorChange: Object.fromEntries([
		...floorChanges('locked', {
			1: [2000],
			6: [2001],
			14: [1102, 1116, 1117, 1118, 1163, 1175, 1176, 1180, 2002, 2013],
			16: [1000],
			17: [1115],
			18: [1009, 1094],
			64: [2007, 8020, 11002, 12001],
			65: [2004, 11003, 12002],
			66: [2003, 11004, 12003],
			67: [2009, 11005, 12004],
			68: [1096, 2006, 11006, 12005],
			69: [2010, 11007, 12006],
			70: [2005, 11008, 12007],
			71: [2008, 11009, 12008],
			72: [2011, 11010, 12009],
			73: [1120, 1121, 2012, 11011, 12010],
		}),
		...floorChanges('deckOnly', {
			1: [
				...range(1002, 1005),
				1007,
				1008,
				...range(1010, 1021),
				1023,
				1095,
				1097,
				1119,
				1124,
				1125,
				1128,
				1130,
				1132,
				1134,
				1135,
				1138,
				...range(1141, 1151),
				1153,
				...range(1155, 1162),
				...range(1165, 1169),
				1171,
				1172,
				1173,
				1178,
				6000,
				11001,
			],
			14: [...range(1181, 1213), 6012, 11000, 12000],
			64: [1136, 1137, 1140],
			67: [1123, 1174],
			68: [1129, 1139],
			70: [1126, 1164, 1170],
			71: [1131, 1154],
			72: [1133],
			73: [1122, 1127, 1152, 1177],
		}),
		...floorChanges('always', {
			1: [12011],
			64: [6001],
			65: [6002],
			66: [6003],
			67: [6004],
			68: [6005, 6013],
			69: [6006, 6014],
			70: [6007],
			71: [6008, 6015],
			72: [6009, 6016],
			73: [6010, 6017],
		}),
	]),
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
	const marks = [...debris].flatMap(([y, cols]) => cols.map(x => ({ label, x: x + w - 77, y: y + h - 71 })))
	// baratie_1f.map: floor 1 is a 17×15 rectangle without its corners.
	// Every other unblocked cell is deck 14, even under debris.
	for (const y of range(54, 68)) {
		const inset = y === 54 || y === 68 ? 1 : 0
		for (const x of range(58 + inset, 74 - inset)) {
			marks.push({ label: '室内地板', x: x + w - 77, y: y + h - 71 })
		}
	}
	return {
		marks,
		obstacle: { label },
	}
}
