import type { Preset, Rect, TerrainEdits } from './grid.ts'

export type Piece = Rect & { key: string }
export interface Floor { preset: Preset, terrain?: TerrainEdits, tiles: Piece[] }

// Switch CaveMap.txt columns 66+x (zero based), x=2..28, after FindFloor
// clears cells without flag 1 and the two-cell ranges in columns 51/52.
// . open, # Block, X 125, s/S 111/113, d 108, g 115/123/138, m 116,
// b 122, h 134, r 136, c 137. Only s is initially uncovered among s/S.
const rows = [
	'#g#s...#d#g#..###g#m##g##cb',
	'm###d#g#S##cb##gd#..#hg###b',
	'#dc#Sr###g#d#..#Sg##m##c#gd',
	'XSgdc#r#g##S##dm##g##rg#d#S',
	'.##S#d#r##gc##Sg..dg#rdmSgb',
	'#dg#gS#rb#dm##g#g#S#rrS#c#d',
	'#Sb#dgr..#S#c.hd#g#m#r##d#S',
	'dg#gS##rrm##g##Sc#d#rrdgS##',
	'S#d##c##r##g#..#g#Sd#rS#gmd',
	'X#S#gbdrr##d#g#g#mcS#r#d##S',
	'#dcbg#S#r##Sgm#d####rrbSgdg',
	'#S#dcg..rr##g##Sg#d#rdmc#S#',
	'b##S#db##rm#dg##c#SrrSgbghd',
	'dc..#S##rrg#S#g.gd.r..d#m#S',
	'S#dc..g#r..#g.##mSdr##Sg#d#',
	'XbS#ghd#rr#g#dc###SrrmgdgSb',
	'X#gcd#S#rrdm#S##g##rr##S#cd',
	'dc##S#g.rgS#g#..d#m#r###d#S',
	'S#.d#cbrrbg#c#g#S#gdrr#gSmd',
	'.dbS#.gr.d#.gmc##..S#rrdg#S',
	'bS#.mrr##S#g#d#cg#g#rr#Sbd#',
	'rrrrr#..#b##gScgdmh#grdg#S#',
	'r.#rr###g#d#gcg#S###rrSmg#d',
	'r#.r.#g#mdS#b#gc.bd#gr#bd#S',
	'#####dg##S#grrm..#S#rr##Scd',
	'r#d##S#c##grr..#..#g#rrdgmS',
	'##Sgc#mdg##rrr#g##..rr#S#d#',
	'bg##g##S#d#grr#b#m##dc..gS#',
	'..#d#..#mSrrg#d##gc#S#.g##g',
	'###S#gdb##rrr#S#c##g##dm#g#',
	'#dg..#S#grrg#m#..###c#S##d#',
	'#Sg#dm##rrrrg#g#d######c#S#',
	'##g#S#gdrrrg###gS##m#d#..c#',
	'.#d#g##S#rrbdgm#.c#g#S#..##',
	'dmS##d#grrr#S#g###g#c##g###',
	'S#dr#Sgdrrrhg###h#gb##c#m#d',
	'dgSrcd#Srr#####m#c###rrgd#S',
	'Sd#rrSm##g#d#g##g###rrrrScd',
	'mSdrr#g##g#Scg##b#g.#rrrd#S',
	'##S#bg#..#g###dgc#m##rrrS#d',
	'#d#g#.#c#####gS##d##rrgd#mS',
	'#Sgrrg.#d#m#c####S#g#g#S###',
	'm##rrr##S#gb..#cg###d#..#g#',
	'r#hrr##g#g#gm#gd##c#S#g#bbb',
	'rr####d#g####c#Shg#b#g#m#rr',
	'rr#g#mShg.##g#..##d#c##rrrr',
	'rr##b#####gd####dcS#mgrrrrr',
	'rr##d#g#cgmS#rg#S#g#gdrrrrr',
	'rrd#S##bg#dg#rr#mgdc#S#grrr',
	'r#Sgdcr###S#drrr##Sgmdrrrrr',
	'd#g#Srrrmd##Sgrr#.cd#Sgrrrr',
	'Smgd#grr#Scdbgrrrd#Sg###rrr',
	'#gcS#drr#g#Sm#drrS###d#g###',
	'#####S#cd###g#S##g.ghSm##d#',
	'#dgmg###Sb#d#c..g#####d#gS#',
	'#S##db#grrgS###dcm#rr#S##gd',
	'd#g#S##grr#cdg#S###rrr#dm#S',
	'Sb#h#mdrrg##S#.c#drrrg#Sgd#',
	'##d###Srr#d#c#m#gS#grrrd#Sg',
	'#mS#dgrrr#S###d.#cg#rrrS##d',
	'd###S#rrgc##g#S#gd###m####S',
	'Sgcd#bd###m...###S##d#gh..#',
	'#d#SrrSc#d##rr#.g#m#Sgg#d##',
	'#Sgdrr#m#Scdrrrrbd#g####S#g',
	'r##Sdrrdg##S##rrrS##cd#m#g#',
	'r.##Sg#S#d#mgrrr#cd#gS##bd#',
	'rr#hm#..#Sg#drrrg#Scd#rg#Sd',
	'rrr#d#cg####Srrg#d#mSrgr#dS',
	'rrd#Sg##g#c#gd###S###grrmSd',
	'r#S#d#gr#..g#S#cd##gd#rd#mS',
	'#dg#Srrrm#dg#c##Srg#S#gSd##',
	'mScd#rrrg#S###d#grrr..##Sgd',
	'###S#drrg#b##gScdrrr#mdb#gS',
	'd###gS###d#mc###Srrd#gS#..#',
	'S#m#g#.c#Sg########S#d##dg#',
	'r##h###g####gc#m.db##SrgS#d',
	'r###g#m#b####g#c#S#d#rrr#dS',
	'rmd##g#g###d##.c#d#Sgrrd#S#',
	'rgS##d#rm#cS#d#rrSg#dgrS##d',
	'r##dcSrrgd#b#Srrgd#mSrrd#gS',
	'rgdS##rr#S#cd#rrrS#gdrgSm#d',
	'rrSg#gdrr#dmSgc#...#S#d##gS',
	'rr###mSd##Sgc##g#d####Sb...',
	'rr..dg#S#c##grr#mS##dgrrrrr',
	'rd##S#c#gm###r#d#.g#Sbrrrrr',
	'#Sm#####g#dgcrrSg##db##rrrr',
	'#..b#dg###S#grg###mScdg#rrr',
	'###d#S#g##g###rgdc###Smrrrr',
	'r##S#gc#dg###md#Sg#r..gdrrr',
	'rrd#c#gmS#d.##S###rrrd#Sgrr',
	'grSm#d##rrS#dgc##grrrS#drrr',
	'rgd##Sgrrr#mSc#d#rgr#d#Srrr',
	'r#S#.drrrg.d##cS#mrg#Sd#grr',
	'r#gd#S#bcg#Sg#####d.#mSrrrr',
	'rr#S#cm##dgrr##d##S##g#rr#r',
	'rr..###c#SgrrrmS#.g#d#grrrr',
	'rgr#g#g###cgrr##bdm#Sgrrrrr',
	'rr#r#m###g#d..###Sgcrrgrrrr',
	'rrrr.#d##m#S#gcg###grrrrrrr',
	'rrrrg#S#c###b##g#cgrgrgggm#',
]

const tools = { 可达点: 5, 地表入口: 8, 天然梯: 208, 干地: 6, 店铺墙: 101, 挑空上层: 98, 挑空下层: 99, 水: 1, 水墙积水: 10, 洞口: 20, 清障: 0, 火: 4, 生成器: 204, 连续挑空: 100, 障碍: 2 }
export const caveTools: Record<string, number> = tools
const labels = new Map(Object.entries(tools).map(([name, code]) => [code, name]))
const obstacles: Record<string, string> = { b: '闪耀岩', c: '骨牢', d: '通道', g: '生成器', h: '洞口', m: '封印怪', r: '易碎岩', S: '天然梯' }
const tenants = [[210, 213], [400, 407], [500, 522], [600, 607], [700, 704]] as const

const stairs = [208, 209, 221, 266]
const dividers = [180, 181, 293, 294, 295, 296]
const generators = [204, 205, 206]
const wetAllowed = [227, 241, 248, 249, 255, 262, 273, 278, 279]
const wetOnly = [238, 239, 240]

function chip({ key }: Piece) {
	return Number(/^(?:facility:)?(?:facility|chip)-(\d+)$/.exec(key)?.[1])
}

export function caveBoundary(preset: Preset, x: number) {
	const base = rows[Number(preset.id.slice(5)) - 1]?.[x - 2]
	return !base || base === 'X'
}

// 清障 reveals the underlying feature; 干地 records an already empty cell.
// Only infer disconnected rooms when the plan has a known access point.
function cells({ preset, terrain, tiles }: Floor, stairSource?: number) {
	const row = rows[Number(preset.id.slice(5)) - 1] ?? ''
	const sources = new Set<number>()
	let space = -1
	let start = true
	const result = Array.from({ length: preset.w }, (_, x) => {
		const base = row[x - 2] ?? ''
		const edit = terrain?.[x]
		const boundary = caveBoundary(preset, x)
		const block = boundary || edit === tools.障碍 || (edit === undefined && base !== '.' && base !== 's')
		const tile = tiles.find(t => t.x <= x && x < t.x + t.w)
		const natural = base === 's' || (base === 'S' && edit === tools.清障) || edit === tools.天然梯
		const generator = edit === tools.生成器 || (base === 'g' && edit === tools.清障)
		let feature = natural ? 208 : generator ? 204 : 0
		if (edit === tools.清障 && (base === 'd' || base === 'm'))
			feature = base === 'd' ? 203 : 207
		const building = tile ? chip(tile) : feature
		const split = block || dividers.includes(building)
		if (!split && start)
			space++
		start = split
		if (!split && (x === stairSource || stairs.includes(building) || edit === tools.可达点 || edit === tools.地表入口))
			sources.add(space)
		const ground = base === 'h' && (edit === undefined || edit === tools.清障) ? 20 : edit
		const wet = edit === tools.水 || edit === tools.水墙积水
		let label = ground === undefined || ground === tools.清障 ? undefined : labels.get(ground)
		if (block)
			label = boundary ? '边界' : obstacles[base] ?? '障碍'
		else if (feature)
			label = natural ? '天然梯' : generator ? '生成器' : obstacles[base]
		return { block, boundary, building, edit, feature, ground, label, occupied: !!tile || !!feature, space: split ? 99 : space, wet, x }
	})
	return result.map(c => ({ ...c, unreachable: c.space !== 99 && sources.size > 0 && !sources.has(c.space) }))
}

export function caveMap(preset: Preset, terrain?: TerrainEdits, tiles: Piece[] = []): Preset {
	const blocked: Preset['blocked'] = []
	const marks: Preset['blocked'] = []
	for (const c of cells({ preset, terrain, tiles })) {
		const label = [c.label, c.unreachable && '不可达', `区${c.space}`].filter(Boolean).join(' · ')
		const point = { label, x: c.x, y: 0 }
		if (!c.boundary)
			marks.push(point)
		if (c.block || c.unreachable || c.edit === tools.火 || c.feature || c.space === 99)
			blocked.push(point)
	}
	return { ...preset, blocked, marks }
}

// Pass existing tiles excluding the moving piece. 'atrium' checks the dig
// operation before the caller records the resulting terrain on both floors.
export function caveError(current: Floor, above: Floor | undefined, below: Floor | undefined, tile: Piece, sourceX?: number): string | undefined {
	const id = chip(tile)
	const atrium = tile.key === 'atrium' || id === 139
	const depth = Number(current.preset.id.slice(5))
	// Ignore a stair's footprint for collision checks, but keep its room accessible.
	const row = cells(current, stairs.includes(id) ? sourceX : undefined)
	if (tile.y !== 0 || tile.h !== 1 || tile.x < 0 || tile.w < 1 || tile.x + tile.w > row.length)
		return '超出洞窟范围。'
	for (const c of row.slice(tile.x, tile.x + tile.w)) {
		if (c.block || c.unreachable || c.occupied || c.edit === tools.火)
			return c.unreachable ? '该区不可达。' : c.occupied ? '已有建筑或生成器。' : c.edit === tools.火 ? '有火。' : '请先清障或避开边界。'
		const opening = c.ground === 98 || c.ground === 100
		if (atrium) {
			const down = below && cells(below)[c.x]
			if (depth < 1 || depth >= 100 || opening || (down && (down.block || down.unreachable || stairs.includes(down.building) || dividers.includes(down.building) || generators.includes(down.building))))
				return '挑空需要下层可达、无障碍和楼梯，本格不能已挑空。'
			continue
		}
		if ((opening || c.ground === 20) !== (id === 220))
			return '桥与洞口或挑空地形必须对应。'
		if (c.wet && !wetAllowed.includes(id) && !wetOnly.includes(id))
			return '水中不能建造该设施。'
		if (!c.wet && wetOnly.includes(id))
			return '该设施需要水。'
		if (id === 240 && c.edit !== tools.水墙积水 && !current.preset.label.includes('水墙'))
			return '钓鱼场需要水墙。'
		if (tenants.some(([min, max]) => id >= min && id <= max) && c.edit !== tools.店铺墙)
			return '需要店铺墙。'
		if (stairs.includes(id)) {
			if (c.ground === tools.挑空下层)
				return '挑空下方不能建造楼梯。'
			if (sourceX !== undefined && row[sourceX]?.space !== c.space)
				return '楼梯只能在同一空间内搬移。'
			const up = above && cells(above)[c.x]
			const entrance = c.edit === tools.地表入口 || (up && [58, 70].includes(up.building))
			if ((up && (up.block || up.unreachable || up.ground === 20 || generators.includes(up.building))) || (depth === 1 && !entrance))
				return '楼梯上方须可达、无障碍、洞口或生成器，首层须对准入口。'
			if (row.some(other => stairs.includes(other.building) && Math.abs(other.x - c.x) < 5))
				return '同层楼梯横距至少为 5 格。'
		}
		if (id === 222 && ((above && cells(above)[c.x]?.block) || row.some(other => other.building === id)))
			return '输矿设施上方须无障碍，且每层只能有一个。'
	}
	return undefined
}
