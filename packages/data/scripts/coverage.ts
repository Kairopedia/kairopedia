import type { CatalogType } from '@kairopedia/schema'

import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { GAMES_DIR, validateGamesDir } from '../src/validate.ts'

const root = path.resolve(GAMES_DIR, '../../..')
const matrix = await readFile(path.join(root, 'docs/data-architecture.md'), 'utf8')
const references = new Map<string, { basis: string, labels: string[], note: string, url: string }>()
for (const line of matrix.split('\n')) {
	const survey = /^\| `([\w-]+)` \| \[([^\]]+)\]\((https:\/\/[^)]+)\) \| ([^|]+) \| ([^|]+) \|$/.exec(line)
	if (survey) {
		const [, id, basis, url, labels, note] = survey
		if (!id || !basis || !url || !labels || !note || references.has(id)) {
			throw new Error(`无效或重复的分类调查：${line}`)
		}
		references.set(id, { basis, labels: labels.split('、'), note, url })
		continue
	}
	const match = /^\| `([\w-]+)` \| \d+ \| ([^|]+) \| ([^|]+) \| (✓?) \|$/.exec(line)
	if (!match?.[1]) {
		continue
	}
	const [, id, existing, other, combo] = match
	const labels = `${existing}, ${other}`.split(', ').filter(label => label !== '—')
	if (combo) {
		labels.push('组合')
	}
	references.set(id, { basis: '同 ID 分类参考', labels, note: '', url: '' })
}
if (!references.size) {
	throw new Error('未读取到 docs/data-architecture.md 的分类矩阵')
}

// 合并标签只用于提示待查分类，不能据此判定整张表已收全。
const types: Record<string, CatalogType[]> = {
	'主机': ['console'],
	'主题': ['theme'],
	'任务/委托': ['quest', 'commission'],
	'办公室': ['office'],
	'员工': ['staff'],
	'商品': ['product'],
	'地图/地区': ['region'],
	'奖项': ['award'],
	'学校规模': ['school'],
	'家具': ['furniture'],
	'怪物': ['monster'],
	'技能': ['skill'],
	'料理': ['dish'],
	'活动': ['activity'],
	'研究': ['research'],
	'社团': ['club'],
	'竞争公司': ['rival'],
	'竞赛': ['competition'],
	'类型': ['genre'],
	'类型/主题': ['genre', 'theme'],
	'职业': ['job'],
	'装备': ['equipment'],
	'规则': ['mechanic'],
	'角色': ['character'],
	'训练': ['training'],
	'设施': ['facility'],
	'道具': ['item'],
	'顾客': ['customer'],
	'食材': ['ingredient'],
}

const { bundles, issues } = await validateGamesDir(GAMES_DIR)
if (issues.length) {
	throw new Error(issues.map(issue => `${issue.file}: ${issue.message}`).join('\n'))
}

const rows = [['作品', 'ID', '收录分区', '玩法形态', '已有分类及条数', '对照状态', '未匹配分类（待核）', '需判断如何建表', '图鉴数', '组合数', '问答数', '示例数', '图鉴无逐条来源', '组合无逐条来源', '官网', '问答来源', '图鉴及组合来源', '档案来源说明', '候选分类', '独立调查来源', '版本限制与补录重点']]
for (const { catalogs, combos, game, official } of bundles) {
	const isRetro = game.releases.length > 0 && game.releases.every(rel => rel.platform === 'pc' || rel.platform === 'mobile-jp')
	const isNonZh = !isRetro && game.appStore.length > 0 && !game.appStore.some(listing => listing.languages.includes('zh-Hans'))
	const section = isRetro ? '早期档案' : isNonZh ? '暂无简中' : '主作品库'
	const playMode = isRetro || isNonZh
		? '—'
		: game.tags.includes('online')
			? '联网网游'
			: game.tags.includes('f2p')
				? '免费内购'
				: '买断单机'
	const file = path.join(root, 'content/guides/basics', `${game.id}.json`)
	const basics: { sources: string[], topics: { entries: unknown[] }[] } = existsSync(file)
		? JSON.parse(await readFile(file, 'utf8'))
		: { sources: [], topics: [] }
	const items = Object.values(catalogs).flatMap(catalog => catalog.items)
	const pairs = combos?.combos ?? []
	const records = [...items, ...pairs]
	const sources = new Set(records.flatMap(row => row.source ? [row.source] : []))
	const reference = references.get(game.id)
	const missing = reference?.labels.filter(label => label === '组合'
		? !pairs.length
		: !types[label]?.some(type => catalogs[type]?.items.length))
	rows.push([
		game.names['zh-Hans'],
		game.id,
		section,
		playMode,
		game.catalogTypes.map(type => `${type}: ${catalogs[type]?.items.length}`).join('；'),
		reference?.basis ?? '待独立调查',
		missing?.join('、') ?? '',
		missing?.filter(label => label !== '组合' && !types[label]).join('、') ?? '',
		String(items.length),
		String(pairs.length),
		String(basics.topics.flatMap(topic => topic.entries).length),
		String(records.filter(row => row.source?.includes('脚手架')).length),
		String(items.filter(row => !row.source).length),
		String(pairs.filter(row => !row.source).length),
		official?.officialUrl ?? '',
		basics.sources.join('\n'),
		[...sources].join('\n'),
		game.source ?? '',
		reference?.labels.join('、') ?? '',
		reference?.url ?? '',
		reference?.note ?? '',
	])
}

console.log(rows.map(row => row.map(cell => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\n'))
