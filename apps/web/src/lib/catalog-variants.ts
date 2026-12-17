import type { CatalogGroupView, CatalogRowView } from '@/components/catalog-table'

import { formatStatValue } from '@/lib/i18n'

// Compare the full tab before filtering or pagination. Keep the original name for exact links and relations.
export function labelVariants({ rows, stats }: Pick<CatalogGroupView, 'rows' | 'stats'>) {
	for (const peers of Map.groupBy(rows, row => row.name).values()) {
		if (peers.length < 2)
			continue

		function distinct(read: (row: CatalogRowView) => string | undefined) {
			const labels = peers.map(read)
			return labels.every(value => value && value.length <= 24 && !['未列出', '—', '未知'].includes(value)) && new Set(labels).size === peers.length
		}

		const choices: ((row: CatalogRowView) => string | undefined)[] = [
			row => row.category,
			row => row.stats.size && row.stats.hp ? `${row.stats.size} · HP ${row.stats.hp}` : undefined,
			row => String(row.stats.play ?? '').match(/图标纹路：([^）]+)/)?.[1],
			row => row.stats.pairs ? `如${String(row.stats.pairs).split('；')[0]}` : undefined,
			row => row.stats.color && /^[男女]装、/.test(String(row.stats.traits)) ? `${row.stats.color} · ${String(row.stats.traits).split('、')[0]}` : undefined,
		]
		const keys = ['type', 'region', 'planet', 'track', 'target', 'color', 'role', 'condition', 'extra', 'fixed', 'level', 'money', 'sponsor']
		for (const key of new Set([...keys, ...stats.map(stat => stat.key)])) {
			const stat = stats.find(column => column.key === key)
			if (!stat)
				continue
			choices.push((row) => {
				const value = row.stats[key]
				if (typeof value === 'number' || (key === 'level' && value && /^\d/.test(value)))
					return `${stat.label} ${formatStatValue(value, stat.label)}${stat.suffix}`
				return value?.replace(/^事件条件：/, '')
			})
		}
		choices.push(row => row.unlock, row => row.note?.split('。').find(text => text.startsWith('图中')))
		const describe = choices.find(distinct)
		for (const row of peers) {
			row.variant = describe ? describe(row) : `#${String(rows.indexOf(row) + 1).padStart(3, '0')}`
		}
	}
}
