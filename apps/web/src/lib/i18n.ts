import type { AccentColor, CatalogType, ComboRating, LocalizedText, Platform } from '@kairopedia/schema'

export type Locale = 'en' | 'ja' | 'zh-Hans' | 'zh-Hant'

export const DEFAULT_LOCALE: Locale = 'zh-Hans'

export function pickText(text: LocalizedText | undefined, locale: Locale = DEFAULT_LOCALE): string {
	if (!text) {
		return ''
	}
	return text[locale] ?? text['zh-Hans'] ?? text['zh-Hant'] ?? text.en ?? text.ja ?? ''
}

export const PLATFORM_LABELS: Record<Platform, string> = {
	'android': 'Android',
	'ios': 'iOS',
	'mobile-jp': '日区功能机',
	'ps4': 'PS4',
	'steam': 'Steam',
	'switch': 'Switch',
	'switch2': 'Switch 2',
	'web': 'Web',
	'xbox': 'Xbox',
}

export const CATALOG_TYPE_LABELS: Record<CatalogType, string> = {
	character: '角色',
	dish: '料理',
	facility: '设施',
	furniture: '家具 / 装潢',
	genre: '类型',
	ingredient: '食材',
	item: '道具',
	job: '职业',
	research: '研究',
	staff: '人物',
	theme: '内容 / 主题',
}

export const COMBO_RATING_LABELS: Record<ComboRating, string> = {
	bad: '不佳',
	good: '不错',
	great: '杰作',
	normal: '普通',
}

export const TAG_LABELS: Record<string, string> = {
	'classic': '经典',
	'collab': 'IP 联名',
	'game-dev': '游戏开发',
	'hot-springs': '温泉',
	'layout': '设施布局',
	'management': '经营管理',
	'new-release': '新作',
	'restaurant': '餐厅经营',
	'simulation': '模拟经营',
}

export function formatTag(tag: string): string {
	return TAG_LABELS[tag] ?? tag
}

export const ACCENT_DOT: Record<AccentColor, string> = {
	amber: 'bg-amber-500',
	emerald: 'bg-emerald-500',
	rose: 'bg-rose-500',
	sky: 'bg-sky-500',
	violet: 'bg-violet-500',
}
