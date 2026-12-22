export const SITE = {
	description: 'Kairopedia 开罗游戏百科：持续更新、结构化、查询友好的中文开罗游戏攻略、组合表与全作品图鉴。',
	email: 'i@xat.sh',
	name: 'Kairopedia',
	title: 'Kairopedia 开罗游戏百科',
	url: 'https://kairopedia.com',
} as const

export function formatPageTitle(pageTitle?: string): string {
	if (!pageTitle) {
		return `${SITE.title} - 开罗游戏攻略、组合表、图鉴`
	}
	return `${pageTitle} - ${SITE.name}`
}

export function formatDate(date: Date): string {
	return date.toISOString().slice(0, 10)
}

export function formatNumber(value: number): string {
	return value.toLocaleString('zh-CN')
}
