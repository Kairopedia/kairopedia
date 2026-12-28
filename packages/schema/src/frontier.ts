import type { Preset, Rect, TerrainEdits } from './grid.ts'

// Switch a00.map 最底层，逐行记录 48 海和 192 雪湖的闭区间。区域层和上层占位另判。
const water: [y: number, left: number, right: number][] = [
	[2, 2, 4],
	[3, 2, 4],
	[3, 23, 25],
	[4, 3, 4],
	[4, 22, 27],
	[5, 22, 23],
	[5, 27, 28],
	[6, 22, 23],
	[6, 27, 28],
	[7, 22, 23],
	[7, 27, 28],
	[8, 23, 28],
	[9, 24, 27],
	[21, 12, 22],
	[22, 12, 22],
	[23, 12, 13],
	[23, 18, 22],
	[24, 12, 13],
	[24, 21, 22],
	[25, 12, 13],
	[25, 21, 22],
	[26, 12, 13],
	[26, 21, 22],
	[27, 12, 14],
	[27, 21, 22],
	[28, 12, 14],
	[28, 21, 22],
	[29, 12, 14],
	[29, 21, 22],
	[30, 12, 14],
	[30, 20, 22],
	[31, 12, 22],
]

export const frontierMarks: Preset['blocked'] = water.flatMap(([y, left, right]) =>
	Array.from({ length: right - left + 1 }, (_, i) => ({ label: left >= 22 ? '雪湖' : '海面', x: left + i, y })))

// chips.txt 首列 ID，不是排序号。按图鉴中的静态权限分组；所有 rotateRefId 均为 -1。
const keys = (ids: number[]) => new Set(ids.map(id => `facility:facility-c${id}`))
// BuildMode starts at chips.txt frame, while the catalog always lists the unturned size.
const left = keys([21, 23, 38, 59, 60, 62, 63, 71, 72, 73, 74, 75, 76, 87, 97, 107, 109, 116, 120, 122, 124, 174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 191, 198, 269])
const right = keys([117, 133, 137])

export function frontierStart(key: string) {
	return left.has(key) ? 3 : right.has(key) ? 1 : undefined
}

const ground = keys([2, 18, 19, 33, 48, 49, 158, 159, 170, 171, 172, 192, 200, 202, 204])
const roads = keys([1, 157, 201, 203, 261])
const fixedDirection = keys([24, 25, 28, 30, 32, 43, 61, 119, 125, 126, 132, 134, 184, 220, 223, 260])
const rotatable = keys([
	21,
	23,
	26,
	29,
	38,
	40,
	41,
	42,
	59,
	60,
	62,
	63,
	64,
	69,
	70,
	71,
	72,
	73,
	74,
	75,
	76,
	83,
	84,
	87,
	97,
	107,
	109,
	116,
	117,
	118,
	120,
	121,
	122,
	124,
	133,
	135,
	136,
	137,
	141,
	142,
	143,
	144,
	145,
	146,
	147,
	149,
	150,
	151,
	154,
	155,
	156,
	160,
	161,
	162,
	163,
	164,
	165,
	166,
	167,
	168,
	169,
	174,
	175,
	176,
	177,
	178,
	179,
	180,
	181,
	182,
	183,
	185,
	191,
	198,
	199,
	205,
	206,
	207,
	209,
	210,
	211,
	212,
	213,
	214,
	215,
	216,
	217,
	218,
	219,
	221,
	222,
	225,
	226,
	227,
	228,
	229,
	250,
	252,
	262,
	263,
	264,
	265,
	266,
	267,
	269,
])

export function frontierGround(key: string) {
	return ground.has(key) ? Number(key.split('-c')[1]) : undefined
}

// 已清空上层。14 种底层均有 0x4 且无 0x40000、0x800；
// 道路在陆地均通过，只有桥 87 和类型 25（均有 0x2）能跨水。rect 已按方向换宽高。
export function frontierAllows({ h, w, x, y }: Rect, key?: string, edits?: TerrainEdits): boolean {
	if (![x, y, w, h].every(Number.isInteger) || x < 0 || y < 0 || w < 1 || h < 1 || x + w > 32 || y + h > 32)
		return false
	if (key === 'facility:facility-c87' || (key && ground.has(key)))
		return true
	for (let row = y; row < y + h; row++) {
		for (let col = x; col < x + w; col++) {
			const id = edits?.[row * 32 + col]
			if (id === undefined ? water.some(([r, left, right]) => r === row && left <= col && col <= right) : id === 48 || id === 192)
				return false
		}
	}
	return true
}

export function frontierRotate(key: string): boolean {
	return rotatable.has(key)
}

// 只查 0x20000 & 0x40 和 0x20；任务、活动、脚本及地面 2/18 的特殊拆除参数不在图鉴中。
export function frontierMove(key: string): boolean {
	return rotatable.has(key) || fixedDirection.has(key)
}

export function frontierDestruct(key: string): boolean {
	return roads.has(key) || (frontierMove(key) && key !== 'facility:facility-c69')
}
