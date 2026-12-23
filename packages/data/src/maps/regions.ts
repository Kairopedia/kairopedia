import type { Game } from '@kairopedia/schema'

import { astroMarks, frontierMarks, resortGround } from '@kairopedia/schema/grid'

import { islandRows, resortRows } from './islands.ts'

type Preset = NonNullable<Game['layoutPresets']>[number]
type Area = NonNullable<Preset['areas']>[number]
type Box = [x: number, y: number, w: number, h: number]

function cells(label: string, ...boxes: Box[]) {
	return boxes.flatMap(([left, top, w, h]) => Array.from({ length: w * h }, (_, i) => ({
		label,
		x: left + i % w,
		y: top + Math.floor(i / w),
	})))
}

function area(index: number, boxes: Box[], requires?: number[]): Area {
	return {
		id: String(index),
		label: `${index} 区`,
		rects: boxes.map(([x, y, w, h]) => ({ h, w, x, y })),
		...(requires && { requires: requires.map(String) }),
	}
}

// 每个字符代表一块：o 已开，X 可开，. 在边界外。邻接条件只引用未开块。
function blocks(rows: string[], size: number, adjacent: boolean) {
	const areas: Area[] = []
	const blocked: Preset['blocked'] = []
	for (const [j, row] of rows.entries()) {
		for (const [i, tile] of [...row].entries()) {
			if (tile === 'o')
				continue
			const x = i * size
			const y = j * size
			if (tile === '.') {
				blocked.push(...cells('雪坡外', [x, y, size, size]))
				continue
			}
			const neighbors = [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]] as const
			const requires = adjacent && !neighbors.some(([a, b]) => rows[b]?.[a] === 'o')
				? neighbors.filter(([a, b]) => rows[b]?.[a] === 'X').map(([a, b]) => `${a}-${b}`)
				: undefined
			areas.push({
				id: `${i}-${j}`,
				label: `地块 (${x}, ${y})`,
				rects: [{ h: size, w: size, x, y }],
				...(requires && { requires }),
			})
		}
	}
	return { areas, blocked }
}

// map00..02.mab 的河流 29。每行一组，组内每个字符为一个局部列号（32 进制）。
const heianRivers = [
	'0d 0d 0d 0d 01cd 1bcd 126789abd 12456d 1234d 12d 1d 1d 1d 12d 2d 2d 2d 2d 2d 2d 23d 3d 3d 3d 3bcde 3be 3be 34be 4be 4be 4be 4be',
	'1234 1456 1267 12789 29abc 2cde 2efg 2ghi 23ij 1234jkl 134lmn 145nopq 15qrst 15tuv 156v 16 167 17 178 018 08 089 09 09a 0a 0ab 0b 0b 0bc 0c 0cd 0d',
	'ghijklm gijklm gm 012345gm 56789abgm 7bcdefgm 7defgm 7gm 7gm 7gmnopqrs 7gs 7gs 7gstuv 7gv 78gv 789gv 6789agv 6abcdefg 6efgh 56gh 345gh 0123gh 01fgh fgh fgh fgh fgh fghnopqrs fghnopqrs efgh efgh defgh',
]

// a00.map 首层的耐久区号（31 进制），无区和耐久为零的区 0 一并记为 0。
const frontier = [
	'rrrrrttttttttttsssssiiiiijjjjjjj',
	'rrrrrttttttttttsssssiiiiijjjjjjj',
	'rrrrrttttttttttsssssiiiiiiiijjjj',
	'rrrrrttttttttttsssssiiiiiiiiiijj',
	'rrrrrttttttttttsssssiiiiiiiiiiii',
	'rrrrrttttttttttsssssiiiiiiiiiiii',
	'qqqqqqqqqpppppppppppiihhhhhhhhhh',
	'qqqqqqqqqppppppppppphhhhhhhhhhhh',
	'qqqqqqqqqppppppppppphhhhhhhhhhhh',
	'qqqqqqqqqpppppppppppgggghhhhgggg',
	'qqqqqqqqqpppppppppppgggggggggggg',
	'uuuuueeeeddddccccbbbagggggggggff',
	'uuuuueeeeddddccccbbbaaggggggggff',
	'uuuuueeeeddddccccbbbaaggggggggff',
	'uuuuueeeeddddccccbbbaaafffggffff',
	'uuuuueeeeddddccccbbbaaafffffffff',
	'uuuuueeeeddddccccbbbaaafffffffff',
	'uuuuueeeeddddccccbbbaaa444443333',
	'uuuuueeeeddddccccbbbaaa444443333',
	'uuuuueeeeddddccccbbbaaa444433333',
	'uuuuueeeeddddccccbbbaaa442222233',
	'oooooookkkkk99999888665222222222',
	'oooooookkkkk99999988665211111112',
	'oooooookkkkk99999988655001101000',
	'ooooooolllll89999986655000000000',
	'ooooooolllll88999986655000000000',
	'nnnnnnnlllll88888866655000000000',
	'nnnnnnnlllll88888866655000000000',
	'nnnnnnnlllll88888866655000000000',
	'nnnmmmmmmmmm77777776655000000000',
	'nnnmmmmmmmmm77777776665000000000',
	'nnnmmmmmmmmm77777776665000000000',
].flatMap((row, y) => [...row].map((code, x) => ({ index: Number.parseInt(code, 31), x, y })))

// 南岛各档仍用 60×60 原图，逐次并入 map.txt 的新增范围。
const southern: Box[] = [
	[36, 36, 24, 24],
	[36, 20, 24, 16],
	[20, 36, 16, 24],
	[20, 20, 16, 16],
	[0, 20, 20, 40],
	[32, 0, 28, 20],
	[0, 0, 32, 20],
]

function island(index: number, w: number, areas: Area[]): Preset {
	return {
		areas,
		blocked: [],
		h: w,
		id: `island-${index}`,
		label: `岛屿 ${index + 1}`,
		layer: `island-${index}`,
		marks: islandRows[index]!.flatMap((row, y) => [...row].flatMap((tile, x) => tile === '~' ? [{ label: '海面（可填海）', x, y }] : [])),
		note: '开放地块不等于填海。海面需解锁填海并支付费用后才能用作草地。',
		origin: { x: 0, y: 0 },
		source: `map_0${index}.map 第 1、5 列、Map.IsArea、GameForm.TouchEvent_ChangeLayer`,
		w,
	}
}

function resort(layer: keyof typeof resortRows, label: string, source: string, closed: Box[] = []): Preset {
	const blocked = cells('未扩建', ...closed)
	const outside = new Set(blocked.map(({ x, y }) => y * 60 + x))
	return {
		blocked,
		h: 60,
		id: layer,
		label,
		layer,
		marks: resortRows[layer].flatMap((row, y) => [...row].flatMap((tile, x) => tile === '.' || outside.has(y * 60 + x) ? [] : [{ label: resortGround[tile]!, x, y }])),
		note: '海面、草丛、道路和港口是开局的样子，空白是沙滩。客人从港口出发，走道路、桥和沙滩，草丛走不通。海面上放了「沙滩」，那格就算陆地。放一个「港口」，就当把开局的挪过去。',
		origin: { x: 0, y: 0 },
		source,
		w: 60,
	}
}

function hotels(index: number, stages: Box[]): Preset[] {
	return stages.map(([left, top, w, h], stage) => {
		const blocked = cells('非酒店地板', [0, 0, w, h]).filter(({ x, y }) => {
			const col = x + left
			const row = y + top
			if (index === 0)
				return (col < 69 || col > 91) && (stage === 5 ? row < 84 || row > 91 : row === 78 || row === 98)
			return col >= 65 && col <= 70 && (row <= 89 || row >= 95)
		})
		return {
			blocked,
			h,
			id: `hotel-${index}-${stage}`,
			label: `酒店 ${index + 1} · ${stage ? `第 ${stage} 次增筑` : '初始'}`,
			layer: `hotel-${index}`,
			origin: { x: left, y: top },
			source: `map_${index}.map 地板、红毯及 invention.txt 增筑 0–5`,
			w,
		}
	})
}

function slope(index: number, x: number, y: number, rows: string[]): Preset {
	return {
		...blocks(rows, 3, false),
		h: rows.length * 3,
		id: `slope-${index}`,
		label: `雪坡 ${index + 1}`,
		layer: `slope-${index}`,
		origin: { x, y },
		source: `map_${index}.map 雪坡地形 3、7 与 develop_area.txt 的 3×3 开拓块`,
		w: rows[0]!.length * 3,
	}
}

export const regions: Record<string, NonNullable<Game['layoutPresets']>> = {
	'basketball-club-story': [{
		areas: [
			area(0, [[12, 0, 11, 11]]),
			area(1, [[7, 0, 5, 11]], [0]),
			area(2, [[3, 0, 4, 11]], [1, 4]),
			area(3, [[0, 0, 3, 11]], [2, 5]),
			area(4, [[4, 11, 4, 10]]),
			area(5, [[0, 11, 4, 10]], [4]),
		],
		blocked: [],
		h: 21,
		id: 'club',
		label: '篮球俱乐部',
		layer: 'club',
		note: '区 0 自带 7×8 球场。购地另需对应许可。',
		origin: { x: 1, y: 1 },
		source: 'mapMain01.gmap、extendData.txt、ExtendData.Is_extendAble',
		w: 23,
	}],
	// 仅此图转置为 Switch 布局方向，原图 (65,45) 在满图中为局部 (34,54)。
	'dream-park-story': [
		{
			blocked: [],
			h: 20,
			id: 'park-start',
			label: '游乐园 · 初始',
			layer: 'park',
			marks: cells('通道', [4, 17, 2, 3], [6, 14, 4, 6], [10, 16, 4, 4]),
			note: '选择「自由开拓」向外扩建。轨道和区域自带出入口，放下后可拖选扩建。',
			origin: { x: 45, y: 65 },
			source: 'Switch map_0.map 地面 1、通道 329',
			w: 20,
		},
		{
			blocked: [],
			h: 74,
			id: 'park-full',
			label: '游乐园 · 满图',
			layer: 'park',
			marks: [
				...cells('通道', [38, 71, 2, 3], [40, 68, 4, 6], [44, 70, 4, 4]),
				...cells('开拓需装备', [0, 0, 10, 74], [10, 0, 64, 25], [74, 0, 14, 74]),
			],
			note: '已开放全部用地，含需工人装备的地块。',
			origin: { x: 11, y: 11 },
			source: 'Switch map_0.map 通道 329、特殊地块 389、DevelopState.CanDevelop',
			w: 88,
		},
		{
			blocked: [],
			h: 74,
			id: 'park-grow',
			label: '游乐园 · 自由开拓',
			layer: 'park',
			marks: cells('通道', [38, 71, 2, 3], [40, 68, 4, 6], [44, 70, 4, 4]),
			note: '紧贴已开拓地面拖选。外围需工人装备，选择「带装备开拓」表示已获得装备。',
			origin: { x: 11, y: 11 },
			source: 'Switch map_0.map、DevelopState.CanDevelop',
			w: 88,
		},
	],
	'dream-town-island': [
		island(0, 70, [
			area(0, [[22, 0, 24, 22]]),
			area(1, [[46, 22, 24, 17]]),
			area(2, [[0, 22, 22, 17]]),
			area(3, [[22, 39, 24, 31]]),
			area(4, [[0, 0, 22, 22]]),
			area(5, [[46, 0, 24, 22]]),
			area(6, [[0, 39, 22, 31]]),
			area(7, [[46, 39, 24, 31]]),
		]),
		island(1, 74, [
			area(0, [[30, 51, 21, 23]]),
			area(1, [[51, 32, 23, 19]]),
			area(2, [[30, 32, 21, 19]]),
			area(3, [[51, 9, 23, 23], [8, 51, 22, 23]]),
			area(4, [[8, 32, 22, 19]]),
			area(5, [[30, 9, 21, 23]]),
			area(6, [[8, 9, 22, 23]]),
			area(7, [[0, 0, 74, 9], [0, 9, 8, 65]]),
		]),
		island(2, 80, [
			area(0, [[53, 53, 27, 27]]),
			area(1, [[53, 0, 27, 27]]),
			area(2, [[27, 27, 26, 26]]),
			area(3, [[27, 0, 26, 27]]),
			area(4, [[27, 53, 26, 26], [51, 79, 2, 1]]),
			area(5, [[0, 53, 27, 26]]),
			area(6, [[0, 27, 27, 26]]),
			area(7, [[0, 0, 27, 27]]),
		]),
	],
	'epic-astro-story': [{
		...blocks(['XXXXXXXX', 'ooXXXXXX', 'ooXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX'], 3, true),
		h: 24,
		id: 'planet',
		label: '探索星球',
		layer: 'planet',
		marks: astroMarks,
		note: '探索一块可连带开放相邻无任务区。按探索完成、已清除可拆物件计算。桥只跨小河，沼泽只可铺路。',
		origin: { x: 0, y: 0 },
		source: 'blocks.txt、explore.txt、map00.map、chips.txt buildGrounds_',
		w: 24,
	}],
	'final-frontier-story': Array.from({ length: 31 }, (_, stage) => ({
		blocked: frontier.filter(({ index }) => index > stage).map(({ index, x, y }) => ({ label: `区域 ${index} 未开放`, x, y })),
		h: 32,
		id: `planet-${stage}`,
		label: stage ? `开放至区域 ${stage}` : '初始星球',
		layer: 'planet',
		marks: frontierMarks,
		note: '按各区耐久归零、已清除上层障碍计算。海面和雪湖只可放桥或铺地。活动、任务和拆除脚本需自行核对。',
		origin: { x: 0, y: 0 },
		source: 'a00.map 首层、area.txt 的 findTermScript 和耐久、MapChip.get_IsOpen',
		w: 32,
	})),
	'forest-golf-planner': [
		{
			areas: [
				area(0, [[22, 31, 22, 10]]),
				area(1, [[0, 31, 22, 10]]),
				area(2, [[22, 20, 22, 11]], [0, 3]),
				area(3, [[0, 20, 22, 11]], [1, 2]),
				area(4, [[0, 10, 44, 10]], [2, 3]),
				area(5, [[0, 0, 44, 10]], [4]),
			],
			blocked: [],
			h: 65,
			id: 'course',
			label: '高尔夫球场',
			layer: 'course',
			origin: { x: 0, y: 0 },
			source: 'game15/16.gamemap、extendData.txt 区 0–5',
			w: 44,
		},
		{
			areas: [area(6, [[19, 0, 7, 8]]), area(7, [[0, 0, 7, 8]])],
			blocked: [],
			h: 8,
			id: 'clubhouse',
			label: '会所',
			layer: 'clubhouse',
			origin: { x: 9, y: 66 },
			source: 'game15/16.gamemap、extendData.txt 区 6、7',
			w: 26,
		},
	],
	'heian-city-story': heianRivers.map((rivers, i) => ({
		...blocks(['XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXooo', 'XXXXXooo', 'XXXXXooo'], 4, true),
		h: 32,
		id: `city-${i}`,
		label: `古都 ${i + 1}`,
		layer: `city-${i}`,
		marks: rivers.split(' ').flatMap((row, y) => [...row].map(col => ({ label: '河流', x: Number.parseInt(col, 32), y }))),
		note: '在河流上架桥需先研究桥的图纸。',
		origin: { x: 3, y: 3 },
		source: `map0${i}.mab、Area.CanOpen、OpenArea、chips.txt 桥 95 的 ground=29`,
		terrainOnly: { 河流: ['facility:facility-b95'] },
		w: 32,
	})),
	'hot-springs-story-2': [{
		areas: blocks(['XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXooo', 'XXXXXooo', 'XXXXXooo'], 8, true).areas,
		blocked: cells('固定玄关', [50, 51, 4, 1]),
		h: 56,
		id: 'inn',
		label: '温泉旅馆',
		layer: 'inn',
		origin: { x: 12, y: 12 },
		source: 'map00.mab、UpdateLandMap、玄关 8 的 BuildRun',
		w: 64,
	}],
	'pocket-harvest': [{
		areas: [
			area(1, [[14, 18, 7, 10]]),
			area(2, [[21, 13, 7, 5]]),
			area(3, [[14, 13, 7, 5]], [1, 2, 5, 6, 13]),
			area(4, [[21, 7, 7, 6]], [2, 6, 7]),
			area(5, [[8, 17, 6, 11]], [1, 3, 9, 10, 13]),
			area(6, [[14, 7, 7, 6]], [3, 4, 8, 11, 13]),
			area(7, [[21, 0, 7, 7]], [4, 8]),
			area(8, [[14, 0, 7, 7]], [6, 7, 11]),
			area(9, [[0, 23, 8, 5]], [5, 10]),
			area(10, [[0, 17, 8, 6]], [5, 9, 12]),
			area(11, [[8, 0, 6, 8]], [6, 8, 13, 14]),
			area(12, [[0, 8, 8, 9]], [10, 13, 14]),
			area(13, [[8, 8, 6, 9]], [3, 5, 6, 11, 12]),
			area(14, [[4, 0, 4, 4], [0, 4, 8, 4]], [11, 12, 15]),
			area(15, [[0, 0, 4, 4]], [14]),
		],
		blocked: [],
		h: 28,
		id: 'farm',
		label: '农场',
		layer: 'farm',
		marks: [
			...cells('河道', [7, 0, 1, 7], [0, 7, 8, 1], [13, 0, 1, 16], [7, 16, 7, 1], [7, 17, 1, 11]),
			...cells('入口左', [10, 0, 1, 1]),
			...cells('入口中', [11, 0, 1, 1]),
			...cells('入口右', [12, 0, 1, 1]),
		],
		note: '相邻购地另需达成各区条件。河道只允许架桥，北侧三格为原图出入口预留。',
		origin: { x: 0, y: 1 },
		source: 'map00.map 第一、三层、place.txt、UpdateHiddenAreaState',
		terrainOnly: { 入口中: ['facility:facility-f135'], 入口右: ['facility:facility-f137'], 入口左: ['facility:facility-f136'], 河道: ['facility:facility-f16'] },
		w: 28,
	}],
	'shiny-ski-resort': [
		...hotels(0, [[76, 82, 9, 13], [73, 82, 15, 13], [69, 82, 23, 13], [69, 78, 23, 17], [69, 78, 23, 21], [63, 78, 35, 21], [63, 78, 35, 21]]),
		...hotels(1, [[60, 87, 16, 10], [57, 87, 21, 10], [55, 87, 26, 10], [51, 87, 34, 10], [46, 87, 44, 10], [46, 87, 44, 12], [41, 87, 55, 12]]),
		slope(0, 27, 27, [
			'...XXXX...............',
			'.XXXXXXX..............',
			'.XXXXXXXXX............',
			'XXXXXXXXXX............',
			'XXXXXXXXXXXX..........',
			'XXXXXXXXXXXX..........',
			'XXXXXXXXXXXXXX........',
			'.XXXXXXXXXXXXX........',
			'.XXXXXXXXXXXXXXX......',
			'...XXXXXXXXXXXXX......',
			'...XXXXXXXXXXXXXXX....',
			'.....XXXXXXXXXXXXX....',
			'.....XXXXXXXooooXXXX..',
			'.......XXXXXoooooXXX..',
			'........XXXXooooooXXXX',
			'.........XXXXoXooooXXX',
			'...........XXXoooooXXX',
		]),
		slope(1, 6, 9, [
			'................XXXXX......',
			'...............XXXXXXX.....',
			'..............XXXXXXXXX....',
			'.............XXXXXXXXXXX...',
			'.............XXXXXXXXXXXX..',
			'.............XXXXXXXXXXXXX.',
			'.............XXXXXXXXXXXXX.',
			'.............XXXXXXXXXXXXX.',
			'.............XXXXXXXXXXXXX.',
			'.............XXXXXXXXXXXXX.',
			'............XXXXXXXXXXXXXX.',
			'............XXXXXXXXXXXXXX.',
			'............XXXXXXXXXXXXXX.',
			'........XXXXXXXXXXXXXXXXXX.',
			'...XXXXXXXXXXXXXXXXXXXXXXXX',
			'..XXXXXXXXXXXXoooXXXXXXXXX.',
			'.XXXXXXXXXXXXXoooXXXXXXXXX.',
			'XXXXXXXXXXXXXXXoooXXXXXXXXX',
			'XXXXXXXXXXXXXXXoooooXXXXXX.',
			'XXXXXXXXXXXXXXoooooooXXXXX.',
			'XXXXXXXXXXXXXXXXoooooXXXXXX',
			'.XXXXXXXXXXXXXXXXooooXXXXX.',
			'..XXXXXXXXXXXXXXXXooooXXXX.',
			'...XXXXXXXXXXXXXXXooooXXXXX',
			'....XXXXXXXXXXXX........XX.',
			'.....XXXXXXXXXXX........XX.',
			'.....X.X.X.................',
		]),
	],
	'the-sushi-spinnery': [{
		areas: [
			...Array.from({ length: 10 }, (_, i) => area(i, [[i % 5 * 4, i < 5 ? 0 : 4, i % 5 === 4 ? 2 : 4, 4]])),
			area(10, [[0, 8, 4, 4]]),
			area(11, [[4, 8, 4, 4]]),
			area(12, [[0, 12, 4, 4]]),
			area(13, [[4, 12, 4, 4]]),
			area(14, [[0, 16, 4, 2]]),
			area(15, [[4, 16, 4, 2]]),
			area(16, [[8, 14, 4, 4]]),
		],
		blocked: [],
		h: 18,
		id: 'restaurant',
		label: '寿司店内框',
		layer: 'restaurant',
		note: '选择要清除的树区，外墙会随清树范围重画。入口在右侧外框，不占内框。',
		origin: { x: 15, y: 17 },
		source: 'map00.map 第 4 行、ExpandLot、UpdateLotMap',
		w: 18,
	}],
	'tropical-resort-story': [
		...southern.map((_, i) => ({
			...resort('south', `南岛 · ${i ? `第 ${i} 次扩建` : '初始'}`, 'map.txt 南岛 lotInfo、Map.Enlarge、a00.map', southern.slice(i + 1)),
			id: `south-${i}`,
		})),
		resort('rolling', '起伏岛', 'map.txt：a02.map'),
		resort('central', '中央岛', 'map.txt：a01.map'),
	],
}
