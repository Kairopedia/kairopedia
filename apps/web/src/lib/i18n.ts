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
	'pc': 'PC',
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
	'classic': '经典代表',
	'collab': 'IP 联名',
	'culture': '创作娱乐',
	'farm': '农牧自然',
	'food': '美食餐饮',
	'new-release': '近期新作',
	'resort': '度假休闲',
	'rpg': '冒险战斗',
	'school': '校园培育',
	'shop': '商业店铺',
	'sports': '体育竞技',
	'town': '城市建设',
	'transport': '交通航运',
}

export function formatTag(tag: string): string {
	return TAG_LABELS[tag] ?? tag
}

export interface AccentStyle {
	bannerBg: string
	buttonVariant: 'emerald' | 'primary' | 'rose' | 'sky' | 'violet'
	tabActive: string
	text: string
	toggleVariant: 'default' | 'emerald' | 'rose' | 'sky' | 'violet'
}

export const ACCENT_STYLE: Record<AccentColor, AccentStyle> = {
	amber: {
		bannerBg: 'from-kairo-amber-soft/55 to-kairo-paper',
		buttonVariant: 'primary',
		tabActive: 'data-active:border-kairo-amber-deep data-active:text-kairo-amber-deep',
		text: 'text-kairo-amber-deep',
		toggleVariant: 'default',
	},
	emerald: {
		bannerBg: 'from-kairo-emerald-soft/55 to-kairo-paper',
		buttonVariant: 'emerald',
		tabActive: 'data-active:border-kairo-emerald-deep data-active:text-kairo-emerald-deep',
		text: 'text-kairo-emerald-deep',
		toggleVariant: 'emerald',
	},
	rose: {
		bannerBg: 'from-kairo-rose-soft/60 to-kairo-paper',
		buttonVariant: 'rose',
		tabActive: 'data-active:border-kairo-rose-deep data-active:text-kairo-rose-deep',
		text: 'text-kairo-rose-deep',
		toggleVariant: 'rose',
	},
	sky: {
		bannerBg: 'from-kairo-sky-soft/60 to-kairo-paper',
		buttonVariant: 'sky',
		tabActive: 'data-active:border-kairo-sky-deep data-active:text-kairo-sky-deep',
		text: 'text-kairo-sky-deep',
		toggleVariant: 'sky',
	},
	violet: {
		bannerBg: 'from-kairo-violet-soft/55 to-kairo-paper',
		buttonVariant: 'violet',
		tabActive: 'data-active:border-kairo-violet-deep data-active:text-kairo-violet-deep',
		text: 'text-kairo-violet-deep',
		toggleVariant: 'violet',
	},
}
