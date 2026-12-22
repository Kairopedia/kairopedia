import type { Game } from '@kairopedia/schema'

type Size = [w: number, h: number]
interface Cell { label: string, x: number, y: number }

// layout-bounds.md 的尺寸已扣除外墙等边缘；layout-geometry.md 的地形用原图坐标。
function rectangle(label: string, x: number, y: number, w: number, h: number): Cell[] {
	return Array.from({ length: w * h }, (_, i) => ({ label, x: x + i % w, y: y + Math.floor(i / w) }))
}

function bottomRight(right: number, bottom: number) {
	return (w: number, h: number) => ({ x: right + 1 - w, y: bottom + 1 - h })
}

function series(
	layer: string,
	name: string,
	sizes: Size[],
	source: string,
	originAt: (w: number, h: number, index: number) => { x: number, y: number },
	options: { blocked?: Cell[], labels?: string[], marks?: Cell[], note?: string, obstacle?: (index: number) => { label: string, locked?: boolean }, terrainOnly?: Record<string, string[]> } = {},
) {
	return sizes.map(([w, h], index) => {
		const origin = originAt(w, h, index)
		const local = (cells: Cell[]) => cells
			.map(({ label, x, y }) => ({ label, x: x - origin.x, y: y - origin.y }))
			.filter(({ x, y }) => x >= 0 && y >= 0 && x < w && y < h)
		const stage = options.labels?.[index] ?? (index === 0 ? '初始' : `第 ${index} 次扩建`)
		return {
			blocked: local(options.blocked ?? []),
			h,
			id: `${layer}-${index}`,
			label: `${name} · ${stage}`,
			layer,
			...(options.marks && { marks: local(options.marks) }),
			...(options.note && { note: options.note }),
			...(options.obstacle && { obstacle: options.obstacle(index) }),
			origin,
			source,
			...(options.terrainOnly && { terrainOnly: options.terrainOnly }),
			w,
		}
	})
}

const airportSizes = Array.from({ length: 23 }, (_, index): Size => {
	const up = [2, 5, 9, 13, 16, 20].filter(ticket => ticket <= index).length
	return [19 + 2 * (index - up), 19 + 2 * up]
})

const stores: Size[][] = [
	[[7, 4], [8, 6], [9, 7], [10, 8]],
	[[7, 4], [8, 5], [9, 6], [10, 7]],
	[[7, 4], [8, 6], [9, 7], [10, 9]],
	[[7, 6], [8, 8], [9, 9], [10, 11]],
	[[9, 5], [12, 5], [12, 7], [12, 9]],
	[[7, 6], [8, 8], [9, 9], [10, 11]],
	[[7, 6], [9, 8], [10, 10], [11, 11]],
]

export const stages: Record<string, NonNullable<Game['layoutPresets']>> = {
	'8-bit-farm': series('farm', '牧场', [
		[15, 15],
		[19, 15],
		[19, 19],
		[23, 19],
		[23, 23],
		[27, 23],
		[27, 27],
		[31, 27],
		[31, 31],
		[35, 31],
		[35, 35],
		[39, 35],
		[39, 39],
		[43, 39],
		[43, 43],
	], 'Switch a00.map 围栏内侧、zisseki_shop.txt 0–13', bottomRight(43, 43)),
	'cafe-master-story': series('cafe', '咖啡店', [
		[7, 7],
		[9, 7],
		[11, 7],
		[11, 9],
		[13, 9],
		[13, 11],
		[15, 11],
		[15, 13],
		[17, 13],
		[17, 15],
		[19, 15],
		[19, 17],
		[21, 17],
		[21, 19],
	], 'Switch map00.mab、customerRequest.txt 14、BuildShopWall', bottomRight(30, 31), {
		labels: ['初始', '委托免费左扩'],
		note: '普通设施内框已排除右、下临外墙的一格。首次免费扩建后才开放首张扩建券。',
	}),
	'convenience-stories': stores.flatMap((sizes, index) => {
		const area = index + 1
		return series(`store-${area}`, `地区 ${area} 店面`, sizes, `Switch map00_expand00${index}.mab、Alliance.txt 57–77`, (w, h) => ({ x: area === 2 ? 28 - w : area === 5 ? 29 - w : 17, y: 16 - h }), {
			note: '仅含收银区连通地板，合作可扩建三次。收银台和休息室可移动。',
		})
	}),
	'demon-castle-story': series('castle', '魔王城', [[22, 19], [33, 22], [44, 26], [52, 32], [62, 39]], 'Switch game06..08.gamemap、Map.Proc_setExtendArea', (_, h, index) => ({ x: [23, 12, 12, 9, 5][index]!, y: 44 - h })),
	'doraemon-dorayaki-shop-story': series('shop', '铜锣烧店', [
		[12, 12],
		[16, 12],
		[16, 16],
		[20, 16],
		[20, 20],
		[24, 20],
		[24, 24],
		[28, 24],
		[28, 28],
		[32, 28],
		[32, 32],
		[34, 34],
	], 'Switch landmap.txt、事件 200、rank.txt、事件 455', bottomRight(33, 33), {
		labels: ['初始', '安装道具后免费左扩'],
		note: '用地不等于室内地板。首次免费扩建后，升级奖励可用九次，成就第 6 页再送最后一次。',
	}),
	'fashion-mall-story': series('mall', '购物中心', [
		[11, 11],
		[15, 11],
		[15, 15],
		[19, 15],
		[19, 19],
		[23, 19],
		[23, 23],
		[27, 23],
		[27, 27],
		[30, 30],
		[32, 32],
	], 'Android 1.1.4 landmap.txt、rank.txt 1–10', bottomRight(31, 31), {
		note: '升级直接免费扩建，共十次。用地不等于已铺室内地板。',
	}),
	'forest-camp-story': [
		...series('camp', '营地', [
			[18, 20],
			[22, 26],
			[26, 26],
			[30, 26],
			[30, 32],
			[34, 32],
			[38, 32],
			[38, 38],
		], 'Switch map00.mab、kenkyuu.txt 0–6', bottomRight(39, 39), {
			marks: rectangle('河流', 20, 22, 20, 2),
			note: '河上可架桥。购地两次并完成推土机研究后，可逐格或整条清河。',
			obstacle: index => ({ label: '河流', locked: index < 2 }),
			terrainOnly: { 河流: ['facility:facility-c327'] },
		}),
		...series('shop', '商店', [[17, 17], [19, 19], [21, 21], [23, 23], [25, 25], [27, 27]], 'Switch GameMap.CheckLot2、kenkyuu.txt 10–14', bottomRight(28, 28)),
	],
	'jumbo-airport-story': series('airport', '机场', airportSizes, 'Switch GameForm.ExtentionMode、rankup.txt、quest.txt', bottomRight(53, 31), {
		note: '共 22 张扩建券：可购 19 张，任务 10、14、30 各免费赠送一张。跑道可整组移动。',
	}),
	'pocket-academy-3': series('map02', '校园', [
		[18, 18],
		[22, 23],
		[25, 26],
		[28, 29],
		[28, 36],
		[36, 36],
	], 'Switch map02.mab、GameMap.UpdateLot', (_, h) => ({ x: 0, y: 36 - h }), {
		blocked: rectangle('丘陵', 2, 19, 3, 4),
		marks: [...rectangle('湖', 4, 27, 2, 5), ...rectangle('湖', 3, 28, 1, 2)],
		note: '按 map02 标出不可拆的丘陵，初始湖泊可拆。',
		obstacle: () => ({ label: '湖' }),
	}),
	'pocket-arcade-story': series('arcade', '游戏厅', [[6, 6], [11, 6], [11, 11], [14, 11], [14, 16], [17, 16]], 'Switch game.gmap、game_max.gmap、GameForm.ExtendStore', bottomRight(20, 19)),
	'pool-slide-story': series('pool', '水上乐园', [
		[12, 9],
		[17, 9],
		[19, 12],
		[21, 15],
		[22, 19],
		[22, 23],
		[22, 26],
		[22, 29],
	], 'Switch pool_map/map00.gmap、businessActionData.txt 37–43', w => ({ x: 35 - w, y: 13 }), {
		note: '只计内框。免费许可开放首个收费项目，不单独扩建。',
	}),
	'pro-wrestler-story': series('ring', '摔跤擂台', [[11, 11], [13, 13], [15, 15], [17, 17], [19, 19], [21, 21]], 'Switch map06.gamemap、clubActivityData.txt 43', bottomRight(21, 21)),
	'skating-rink-story': series('rink', '滑冰场', [
		[15, 12],
		[15, 14],
		[17, 14],
		[17, 16],
		[19, 16],
		[19, 18],
		[21, 18],
		[21, 20],
		[23, 20],
		[23, 22],
		[25, 22],
		[25, 24],
		[27, 24],
		[29, 25],
	], 'Switch town00..05.mab、任务 35、item.txt、GetIsBuildArea', bottomRight(30, 26), {
		labels: ['初始', '任务免费上扩'],
		note: '冰场和大厅铺地内框。首次任务扩建后另有十二张券。',
	}),
	'wild-park-manager': series('park', '公园', [
		[26, 21],
		[31, 26],
		[36, 31],
		[41, 36],
		[46, 41],
		[51, 46],
		[56, 51],
		[60, 55],
	], 'Switch ExpandParkArea、research.txt 50–56', (_, h) => ({ x: 0, y: 55 - h }))
		// 图层 park 专指《游乐园梦物语》的轨道和铺路规则。预设 id 已写进分享链接，只能改图层。
		.map(preset => ({ ...preset, layer: 'wild-park' })),
	'zoo-park-story': series('zoo', '动物园', [[14, 15], [18, 19], [22, 23], [26, 27], [32, 33]], 'Switch game15..17.gamemap、businessActionData.txt 10–13', bottomRight(33, 34), {
		labels: ['初始', '2 星扩建后', '4 星扩建后', '6 星扩建后', '8 星扩建后'],
		note: '普通布局内框已排除右侧墙底道路，底行保留。',
	}),
}
