import type { Game } from '@kairopedia/schema'

type Presets = NonNullable<Game['layoutPresets']>
type Cell = Presets[number]['blocked'][number]

function cells(w: number, h: number, labelAt: (x: number, y: number) => string): Cell[] {
	const result: Cell[] = []
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			const label = labelAt(x, y)
			if (label)
				result.push({ label, x, y })
		}
	}
	return result
}

// Use the fully expanded hull as the coordinate frame. Stairs are rebuilt, not translated.
function cabins(airship: boolean): Presets {
	const shifts = airship ? [0, 1, 2, 3, 4, 5] : [0, 1, 3, 4, 6]
	return shifts.flatMap((shift, stage) => ['upper', 'lower'].map((layer, lower) => {
		const w = (airship ? 5 : 7) - 2 * lower + 2 * shift
		const h = airship ? 9 - lower + 2 * shift + 2 * Math.floor(shift / 2) : 10 + shift
		const pillars = airship
			? [3, 11 - lower, 19 - lower].slice(0, 1 + Number(stage >= 2) + Number(stage >= 5))
			: stage ? [2, 7, 10] : [2, 7]
		const suffix = airship ? stage : ['dx', 'dx-1', 'dx-2', 'dx-3', 'hard'][stage]
		return {
			blocked: cells(w, h, (x, y) => {
				if ((x === 0 || x === w - 1) && (y === 0 || y === h - 1))
					return '梯'
				return x === (w - 1) / 2 && pillars.includes(y) ? '柱' : ''
			}),
			h,
			id: `${layer}-${suffix}`,
			label: `${airship ? '' : 'DX '}${stage ? `第 ${stage} 次扩建` : '初始'} · ${lower ? '下层' : '上层'}`,
			layer,
			origin: { x: (airship ? 5 : 6) - shift, y: 0 },
			source: airship
				? 'Android 1.2.7 ProAddShipSize、实机格线及 c水饺c 两层图（layout-geometry.md）'
				: 'Switch DX ship_in_map、treasure.txt、ShipInMap.BuildStairway、SubForm.ProAddShipSize',
			w,
		}
	}))
}

// Last indoor row on each non-roof deck, in investment order (layout-bounds.md).
const cruiseEnds = [[13], [16], [18, 16], [21, 19], [23, 21, 19], [25, 23, 21, 19]]
const cruise = cruiseEnds.flatMap((ends, stage) => {
	const h = 17 + ends[0]!
	return [...ends, 0].map((end, index) => {
		const roof = end === 0
		const layer = roof ? 'roof' : `deck-${index + 1}`
		const at = roof ? 10 : 1 + cruiseEnds.find(rows => rows.length > index)![index]!
		const count = roof ? Number(stage >= 1) * 3 + Number(stage >= 3) * 3 : end + 1 - at
		function outdoor(x: number, y: number) {
			if (roof) {
				if (y < 2 || y >= at + count)
					return false
				if (y <= 5)
					return x === 2 || x === 12
				return x >= 2 && x <= 12 && (y !== 6 || x <= 4 || x >= 10)
			}
			return index === 0
				? y >= end + 2 && y <= end + 6 && x >= 4 && x <= 10
				: y === end + 2 && x >= 2 && x <= 12
		}
		return {
			blocked: cells(15, h, (x, y) => outdoor(x, y) || (x >= 2 && x <= 12 && y >= 2 && y <= end) ? '' : '非地板'),
			h,
			id: `${layer}-${h}`,
			insert: { at, count },
			label: `船长 ${h} · ${index + 1}F${roof ? '（顶层）' : ''}`,
			layer,
			marks: cells(15, h, (x, y) => outdoor(x, y) ? '室外' : ''),
			note: '仅标候选地板；大楼梯还须检查室内及上一层，挂画须靠指定墙面。',
			source: 'Switch ship00.map、invests.txt、Deck.Expand、Map.ExtendDeck',
			w: 15,
		}
	})
})

// DX chips.txt: buildGround_ (column 49), grouped by mask. Catalog IDs follow column 1, not row order.
const roomChips: [number, number[]][] = [
	[1, [83, 126, 147, 148]],
	[2, [1, 2, 3, 4, 38, 254, 255, 256, 257]],
	[6, [12, 146]],
	[8, [14, 17, 20, 21, 22, 23, 24, 25, 26, 29, 30, 31]],
	[8, [70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 84, 85, 86, 87, 88, 89]],
	[8, [90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 104, 107, 108, 109]],
	[8, [110, 111, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 127, 128, 129]],
	[8, [130, 131, 132, 133, 134, 135, 136, 140, 141, 143, 144, 145, 149, 150, 151, 152, 153, 154, 155]],
	[8, [160, 161, 162, 163, 164, 165, 170, 171, 172, 173, 174, 175, 176, 177, 183, 184, 185]],
	[8, [200, 201, 202, 203, 204, 205, 220, 221, 222, 223, 224, 225, 226, 227, 228, 229]],
	[8, [240, 241, 250, 251, 258, 259, 260, 261, 262, 263]],
	[9, [252]],
	[12, [142]],
	[14, [105, 106, 112, 113, 253]],
]

function allowedChips(bit: number) {
	return roomChips.flatMap(([mask, ids]) => mask & bit ? ids.map(id => `facility:chip-${id}`) : [])
}

const roomTerrain = { 室内: allowedChips(8), 走廊: allowedChips(1), 阳台: allowedChips(4), 阳台底: allowedChips(2) }

// Interior doors (model 17) sit on individual cells, independent of the 2×2 floor tiles.
const interiorDoors: Record<number, [number, number][]> = {
	4: [[4, 6]],
	5: [[2, 6]],
	6: [[5, 6]],
	15: [[8, 3], [8, 9]],
	16: [[8, 9]],
	17: [[8, 9]],
	18: [[8, 9]],
}

// One symbol per 2×2 tile after overlay: corridor, balcony base, balcony, interior or door anchor.
const rooms = [
	'cccc c... c... cR..',
	'cccc ...c ...c ..Lc',
	'cccc c... c... cR..',
	'cccc ...c ...c ..Lc',
	'cccc cbbb c... c... c... cR.. c... c...',
	'cccc bbbc ...c ...c ...c ...c ..Lc ...c',
	'cccccccc cb.....c cb....Lc cb.....c',
	'cccc c... cR.. c... c... c..b c..b cbbb',
	'cccc ...c ...c ...c ..Lc ...c bb.c bbbc',
	'cccc c... c... cR.. c... c... c... c...',
	'cccc ...c ..Lc ...c ...c ...c ...c ...c',
	'cccccccc c......c c.....Lc c.....cc c....Bbc c....Bbc cR...Bbc cccccccc',
	'cccccccc cBBBBccc cBBBBccc c......c c......c c......c c...D..c cccccccc',
	'cccccccc c......c c......c c......c c......c c......c c......c c...D..c',
	'cccccccc cbbbbbbc c......c c......c c......c c.....Lc c......c c......c',
].map((tiles, index) => {
	const rows = tiles.split(' ')
	const w = rows[0]!.length * 2
	const h = rows.length * 2
	const id = `room-${index + 4}`
	const terrain: Record<string, string> = { b: '阳台底', B: '阳台', c: '走廊' }
	const doors: Record<string, string> = { D: '下门', L: '左门', R: '右门' }
	return {
		blocked: [],
		h,
		id,
		label: `DX 房型 ${index + 4} · ${w}×${h}`,
		layer: id,
		marks: cells(w, h, (x, y) => {
			if (interiorDoors[index + 4]?.some(([dx, dy]) => dx === x && dy === y))
				return '室内门'
			const tile = rows[Math.floor(y / 2)]![Math.floor(x / 2)]!
			return terrain[tile] ?? (x % 2 && y % 2 ? doors[tile] ?? '' : '')
		}),
		note: '门标在模板锚点，左门出口向右一格，下门出口向下一格。走廊和阳台按家具权限判定。',
		source: `Switch DX roomdata.txt ID ${index + 4}、Map.LoadMap、chips.txt 第 49 列、IsBuildPossible`,
		terrainOnly: roomTerrain,
		w,
	}
})

// Station map order, dimensions, lowest/highest floor indices, platform start and entrance anchors.
const stations = [
	['Healthy Hills', 20, 16, 0, 2, 5, [7], [7]],
	['Zippy Town', 24, 11, -1, 1, 5, [7], [7]],
	['West Meadows', 28, 16, -1, 2, 9, [11], [11]],
	['Capital Town', 40, 16, -1, 1, 17, [19, 7, 31], [19, 7, 31]],
	['Stalwart City', 28, 26, -1, 1, 5, [7, 19], [7, 19]],
	['Astir City', 36, 16, -2, 2, 13, [15, 3], [15, 27]],
	['Vogue Town', 28, 21, -2, 2, 5, [7, 19], [7, 19]],
	['Nazar Town', 32, 21, -2, 2, 13, [15], [15]],
] as const

function stationMaps(): Presets {
	const presets: Presets = []
	for (const [name, w, h, low, high, start, front, back] of stations) {
		const levels = Array.from({ length: high - low + 1 }, (_, i) => i <= high ? i : high - i)
		for (const level of levels) {
			const ground = level === 0
			const title = level < 0 ? `B${-level}` : `${level + 1}F`
			const layer = `${name}-${title}`.toLowerCase().replaceAll(' ', '-')
			for (let n = ground ? 0 : 1; n <= (h - 1) / 5; n++) {
				const initial = n === 0
				const left = initial ? start : 1
				const right = initial ? start + 3 : w - 4
				presets.push({
					blocked: cells(w, h, (x, y) => {
						if (x < left || x > right || y < 1 || y >= 5 * Math.max(1, n))
							return '未铺设'
						if (ground && (y === 4 || y === 5))
							return y === 4 ? '轨道' : '间隔'
						if (ground && x === start && y === 3)
							return '站台设施'
						if (ground && x === right && y % 5 === 2)
							return '梯口'
						return ''
					}),
					h,
					id: `${layer}-${n}`,
					label: `${name} · ${title} · ${initial ? '初始站台' : `前 ${n} 区全宽`}`,
					layer,
					marks: ground
						? [
								...front.filter(x => x >= left && x <= right).map(x => ({ label: '入口', x, y: 1 })),
								...back.filter(() => n === (h - 1) / 5).map(x => ({ label: '入口', x, y: h - 2 })),
							]
						: [],
					note: '未拼接站图，保留首站台，其余区按楼面计算。扣除站台设施及重建梯口，不扣可搬物件；实际宽度受地面用地限制。',
					source: 'Switch station_map、map.txt、BuildPlatformMapChips、FillFrontSpace、FillBackSpace',
					w,
				})
			}
		}
	}
	return presets
}

// Multi-storey tenants can span adjacent rows but may not straddle the ground line.
const mall = [12, 14, 16, 18, 20, 22, 24].flatMap(w => ['above', 'below'].flatMap((layer) => {
	const above = layer === 'above'
	const x = (24 - w) / 2
	return Array.from({ length: above ? 16 : 8 }, (_, i) => {
		const h = above ? 5 + i : 1 + i
		return {
			blocked: [],
			h,
			id: `${layer}-${w}-${h}`,
			label: `宽 ${w} · ${above ? `1F–${h}F` : `B${h}–B1`}`,
			layer,
			marks: above ? [11, 12].map(col => ({ label: '入口', x: col - x, y: 0 })) : [],
			note: '按原图行序向下递增楼层。开局仅前三层铺路，地下设施不能跨到地上。',
			origin: { x, y: above ? 8 : 8 - h },
			source: 'Switch PlayerData.NewGame、TenantMap.GetSetSpaceAddress、ExpandDepart',
			w,
		}
	})
}))

// CaveSpaceMap ID 0–99, interior x with initial space flag 99 (not permanent obstacles).
const divisions = [
	[2],
	[],
	[7],
	[2, 8, 23],
	[9, 23],
	[9, 22, 23],
	[8, 23],
	[9, 10, 22, 23],
	[10, 23],
	[2, 9, 10, 23],
	[10, 22, 23],
	[10, 11, 22],
	[11, 21, 22],
	[10, 11, 21],
	[10, 21],
	[2, 10, 11, 21, 22],
	[2, 10, 11, 21, 22],
	[10, 22],
	[9, 10, 22, 23],
	[9, 23, 24],
	[7, 8, 22, 23],
	[2, 3, 4, 5, 6, 23],
	[2, 5, 6, 22, 23],
	[2, 5, 23],
	[14, 15, 22, 23],
	[2, 13, 14, 23, 24],
	[13, 14, 15, 22, 23],
	[14, 15],
	[12, 13],
	[12, 13, 14],
	[11, 12],
	[10, 11, 12, 13],
	[10, 11, 12],
	[11, 12],
	[10, 11, 12],
	[5, 10, 11, 12],
	[5, 10, 11, 23, 24],
	[5, 6, 22, 23, 24, 25],
	[5, 6, 23, 24, 25],
	[23, 24, 25],
	[22, 23],
	[5, 6],
	[5, 6, 7],
	[2, 5, 6],
	[2, 3, 27, 28],
	[2, 3, 25, 26, 27, 28],
	[2, 3, 24, 25, 26, 27, 28],
	[2, 3, 15, 24, 25, 26, 27, 28],
	[2, 3, 15, 16, 26, 27, 28],
	[2, 8, 15, 16, 17, 24, 25, 26, 27, 28],
	[7, 8, 9, 16, 17, 25, 26, 27, 28],
	[8, 9, 16, 17, 18, 26, 27, 28],
	[8, 9, 17, 18],
	[],
	[],
	[10, 11, 21, 22],
	[10, 11, 21, 22, 23],
	[9, 10, 20, 21, 22],
	[9, 10, 22, 23, 24],
	[8, 9, 10, 22, 23, 24],
	[8, 9],
	[],
	[6, 7, 14, 15],
	[6, 7, 14, 15, 16, 17],
	[2, 7, 8, 16, 17, 18],
	[2, 15, 16, 17],
	[2, 3, 15, 16, 17, 24],
	[2, 3, 4, 15, 16, 23, 25],
	[2, 3, 24, 25],
	[2, 9, 24],
	[7, 8, 9, 19],
	[7, 8, 9, 19, 20, 21],
	[8, 9, 19, 20, 21],
	[19, 20],
	[],
	[2, 24],
	[2, 23, 24, 25],
	[2, 23, 24],
	[2, 9, 17, 18, 24],
	[2, 8, 9, 16, 17, 23, 24],
	[2, 8, 9, 16, 17, 18, 23],
	[2, 3, 9, 10],
	[2, 3],
	[2, 3, 15, 16, 24, 25, 26, 27, 28],
	[2, 15, 24, 25, 26, 27, 28],
	[15, 16, 25, 26, 27, 28],
	[15, 26, 27, 28],
	[16, 25, 26, 27, 28],
	[2, 21, 26, 27, 28],
	[2, 3, 20, 21, 22, 27, 28],
	[3, 10, 11, 20, 21, 22, 26, 27, 28],
	[2, 9, 10, 11, 19, 21, 26, 27, 28],
	[2, 8, 9, 10, 20, 27, 28],
	[2, 25, 26, 27, 28],
	[2, 3, 13, 14, 25, 26, 28],
	[2, 3, 13, 14, 15, 25, 26, 27, 28],
	[2, 4, 14, 15, 24, 25, 26, 27, 28],
	[2, 3, 5, 22, 23, 25, 26, 27, 28],
	[2, 3, 4, 5, 22, 23, 24, 25, 26, 27, 28],
	[2, 3, 4, 5, 21, 23],
]

export const floors: Record<string, NonNullable<Game['layoutPresets']>> = {
	'cavern-adventurers': divisions.map((xs, i) => {
		const depth = i + 1
		const water = [4, 8, 16, 18, 26, 55, 61, 66, 95].includes(depth)
		const fire = [14, 28, 29, 30, 68, 69, 70, 97, 99, 100].includes(depth)
		return {
			blocked: [0, 1, 29, 30].map(x => ({ label: '边界', x, y: 0 })),
			h: 1,
			id: `cave-${depth}`,
			label: `第 ${depth} 层${water ? ' · 水墙' : fire ? ' · 火墙' : ''}`,
			layer: `cave-${depth}`,
			marks: xs.map(x => ({ label: '初始分隔', x, y: 0 })),
			note: '清障后分隔会变化，实际落点还须检查可达性、地形、水火和上下层。',
			origin: { x: 0, y: depth },
			source: `Switch CaveMap.txt、CaveSpaceMap.txt ID ${i}`,
			w: 31,
		}
	}),
	'dream-house-days': rooms,
	'high-sea-saga': cabins(false),
	'mega-mall-story-2': mall,
	'pocket-clothier': ['1F', '2F', 'B1', '3F', '4F', '5F', '6F', '7F'].map(title => ({
		blocked: [],
		h: 12,
		id: `shop-${title.toLowerCase()}`,
		label: title,
		layer: `shop-${title.toLowerCase()}`,
		note: '仅为楼层底图；换层型会重设出入口、楼梯及设备，须按实机预留。',
		source: 'Switch request.txt、Map.InitChips、ChangeFloorType',
		w: 12,
	})),
	'skyship-quest-story': cabins(true),
	'station-manager': stationMaps(),
	'the-pyraplex': [{
		blocked: [],
		h: 12,
		id: 'pyramid',
		label: '金字塔侧视图',
		layer: 'pyramid',
		note: '按实际建筑逐格判断下方支撑，不预设阶梯边界。',
		source: 'Switch UserData.Setting、Map.IsInMap、GameForm.ChBuildTenant',
		w: 31,
	}],
	'world-cruise-story': cruise,
}
