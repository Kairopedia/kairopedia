import type { Preset, Rect } from './grid.ts'

// Switch map00.map，按 y、x 排列。假定已发现并完成探索、满足拆除条件，
// 仅清除 chips.txt 带 0x20 的模型，取下层或 destructAfter_（-1 → 0）。
// . = 0/1/42/72/86，N/D/L = 75/78/81（含 88/89/90），S = 73/87。
const ground = [
	'................##NNNNNN',
	'...............S##NNNNNN',
	'.............WS###NNNNNN',
	'.............WF###NNNNNN',
	'.......C.....MS###NNNNNN',
	'..............S###NNNNNN',
	'..............SS~NNNNNNN',
	'..............SS~NNNNNNN',
	'.........FWWWMS###NNNNNN',
	'....FWF..WWFWWM###NNNNNN',
	'....SWWS.SSSS#####NNNNNN',
	'....SWSSSSSSS#####NNNNNN',
	'...SS####MMS####NNNNNNNN',
	'####~##########NNNNNNNNN',
	'####DDDDD#####NNNNNNNNNN',
	'DDDDDDDDDDDD##NNNNNNNNNN',
	'LDDODDDDDDDDD##NNNNNNNNN',
	'LLDDDDDDDDDDDD##NNNNNNNN',
	'LLLDDDDDDDDDDD##.NNNNNNN',
	'XLLDDDODDDDDDDDD.NNNNNNN',
	'LLLDDDDDDDDDDDD##NNNNNNN',
	'LLDDDDDDDDDDDDD#####NNNN',
	'DDDDDDDDDDDDOD##########',
	'DDDDDDDODDDDD###########',
]

const labels: Record<string, string> = {
	'#': '宽河',
	'C': '太空中心',
	'D': '沙漠',
	'F': '美丽的花朵',
	'L': '熔岩高原',
	'M': '泥沼',
	'N': '雪原',
	'O': '绿洲',
	'S': '沼泽',
	'W': '湖泊',
	'X': '无底深渊',
	'~': '小河',
}

export const astroMarks: Preset['blocked'] = ground.flatMap((row, y) =>
	[...row].flatMap((tile, x) => tile === '.' ? [] : [{ label: labels[tile]!, x, y }]))

// explore.txt 中没有类型 1 探索任务的区块，扣除初始四块。仍需满足四邻连通。
export const astroAutomatic = new Set([
	'5-0',
	'5-1',
	'5-2',
	'4-3',
	'5-3',
	'0-4',
	'1-4',
	'2-4',
	'3-4',
	'4-4',
	'4-5',
	'5-7',
	'6-7',
	'7-7',
])

export function astroAllows({ h, w, x, y }: Rect, key?: string): boolean {
	const tile = ground[y]?.[x]
	if (w !== 1 || h !== 1 || !tile)
		return false
	switch (key) {
		case 'facility:facility-4': return tile === '~'
		case 'facility:facility-f21': return tile === '.'
		case 'facility:facility-f103': return 'NDL'.includes(tile)
		case 'facility:facility-2': return '.NDLS'.includes(tile)
		default: return '.NDL'.includes(tile)
	}
}
