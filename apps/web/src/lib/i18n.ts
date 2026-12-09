import type { CatalogType, ComboRating, LocalizedText, Platform } from '@kairopedia/schema'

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
	'switch': 'Nintendo Switch',
	'web': 'Web',
	'xbox': 'Xbox',
}

export const CATALOG_TYPE_LABELS: Record<CatalogType, string> = {
	facility: '设施',
	genre: '类型',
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
