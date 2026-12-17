import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { GAMES_DIR, validateGamesDir } from '../src/validate.ts'

const root = path.resolve(GAMES_DIR, '../../..')
const { bundles, issues } = await validateGamesDir(GAMES_DIR)
if (issues.length) {
	throw new Error(issues.map(issue => `${issue.file}: ${issue.message}`).join('\n'))
}

const rows = [['作品', 'ID', '收录分区', '玩法形态', '已有分类及条数', '图鉴数', '组合数', '问答数', '实机已核验', '示例数', '图鉴无逐条来源', '组合无逐条来源', '官网', '问答来源', '图鉴及组合来源', '档案来源说明']]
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
	rows.push([
		game.names['zh-Hans'],
		game.id,
		section,
		playMode,
		game.catalogTypes.map(type => `${type}: ${catalogs[type]?.items.length}`).join('；'),
		String(items.length),
		String(pairs.length),
		String(basics.topics.flatMap(topic => topic.entries).length),
		String(records.filter(row => row.verified).length),
		String(records.filter(row => row.source?.includes('脚手架')).length),
		String(items.filter(row => !row.source).length),
		String(pairs.filter(row => !row.source).length),
		official?.officialUrl ?? '',
		basics.sources.join('\n'),
		[...sources].join('\n'),
		game.source ?? '',
	])
}

console.log(rows.map(row => row.map(cell => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\n'))
