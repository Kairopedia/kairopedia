import type { Game } from '@kairopedia/schema'

type Preset = NonNullable<Game['layoutPresets']>[number]

// LoadMap: layout != -1 的格为槽位锚点。每组首位是 y，余下为 x；双格锚点在右。
const standard = '2345 43457 534567'
const wide = '2345 43467 534567 74567'
const premium = '2345 3345 43457 534578 6345789 745789 85678 967'
// floor.txt 第 11 列索引 FloorData.MAP_DAT_FILE，不是地图文件的序号。
const types = [
	['a', '一号', '06', wide, ''],
	['b', '二号', '04_f', standard, '757'],
	['c', '三号', '06_f', wide, ''],
	['d', '四号', '01_f', standard, '757'],
	['e', '五号', '02_f', `${standard} 74567`, ''],
	['f', '六号', '03_f', '434567 534567', '246 757'],
	['g', '七号', '05_f', '47 67 74567', '246 446 646'],
	['h', '八号', '04_f', standard, '757'],
	['i', '九号 · 活动会场', '09_f', '', '657 757'],
	['tenant', '租赁', '07', '2345 33 43 53 639 79 85', '35 458 558 658 758 88 98'],
	['luxury', '豪华', '10', premium, ''],
	['prime', '极品', '10', premium, ''],
] as const

function geometry(single: string, double: string, entrance: boolean, stage: boolean) {
	const blocked: Preset['blocked'] = []
	const marks: Preset['blocked'] = []
	const slots = new Set<number>()
	for (const [isDouble, rows] of [single, double].entries()) {
		for (const row of rows.split(' ')) {
			const y = Number(row[0])
			for (const col of row.slice(1)) {
				const x = Number(col)
				if (entrance && (y === 6 || y === 7) && x >= 8)
					continue
				slots.add(y * 12 + x)
				if (isDouble) {
					slots.add(y * 12 + x - 1)
					marks.push({ label: '双格位', x, y })
				}
			}
		}
	}
	for (let y = 0; y < 12; y++) {
		for (let x = 0; x < 12; x++) {
			if (slots.has(y * 12 + x))
				continue
			let label = '非设施位'
			if (x === 1 && y === 4)
				label = '梯口'
			if (x === 1 && y === 5)
				label = '电梯预留'
			if (x === 7 && y === 3)
				label = '柜台后场'
			if (entrance && (x === 8 || x === 9) && (y === 6 || y === 7))
				label = '入口'
			if (stage && x >= 3 && x <= 6 && (y === 2 || y === 3))
				label = '活动舞台'
			blocked.push({ label, x, y })
		}
	}
	return { blocked, marks }
}

// NewGame 指定 1F 一号、2F 二号。其余增层由玩家选型，列表默认展示一号。
const defaults: Preset[] = []
const variants: Preset[] = []
for (const title of ['1F', '2F', 'B1', '3F', '4F', '5F', '6F', '7F']) {
	const layer = `shop-${title.toLowerCase()}`
	for (const passage of title === '2F' || title === '4F' ? [false, true] : [false]) {
		for (const [key, name, file, single, double] of types) {
			const initial = !passage && key === (title === '2F' ? 'b' : 'a')
			const presets = initial ? defaults : variants
			presets.push({
				...geometry(single, double, title === '1F' || passage, key === 'i'),
				h: 12,
				id: initial ? layer : `${layer}-${key}${passage ? '-passage' : ''}`,
				label: `${title} · ${name}${passage ? ' · 已建通道' : ''}`,
				layer,
				note: '双格位向左占两格，不拆分使用。电梯需另建；不预占可调换的设备。',
				source: `Switch floor.txt、map_${file}.map、Map.ChangeFloorType、AddEntrance、request.txt`,
				w: 12,
			})
		}
	}
}

export const clothier: NonNullable<Game['layoutPresets']> = [...defaults, ...variants]
