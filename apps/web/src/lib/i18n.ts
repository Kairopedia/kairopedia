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
	'hot-springs': '温泉旅馆',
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

export interface AccentTheme {
	badge: string
	chipActive: string
	chipHover: string
	chipSoft: string
	dot: string
	headerBg: string
	statText: string
	tabActive: string
	text: string
}

export const ACCENT_THEME: Record<AccentColor, AccentTheme> = {
	amber: {
		badge: 'border-amber-200 bg-amber-50 text-amber-800',
		chipActive: 'border-amber-600 bg-amber-600 text-white',
		chipHover: 'hover:border-amber-300',
		chipSoft: 'border-amber-300 bg-amber-50 text-amber-900',
		dot: 'bg-amber-500',
		headerBg: 'from-amber-50/75 to-popover',
		statText: 'text-amber-700',
		tabActive: 'border-amber-500 text-amber-800',
		text: 'text-amber-800',
	},
	emerald: {
		badge: 'border-emerald-200 bg-emerald-50 text-emerald-800',
		chipActive: 'border-emerald-600 bg-emerald-600 text-white',
		chipHover: 'hover:border-emerald-300',
		chipSoft: 'border-emerald-300 bg-emerald-50 text-emerald-900',
		dot: 'bg-emerald-500',
		headerBg: 'from-emerald-50/75 to-popover',
		statText: 'text-emerald-700',
		tabActive: 'border-emerald-500 text-emerald-800',
		text: 'text-emerald-800',
	},
	rose: {
		badge: 'border-rose-200 bg-rose-50 text-rose-800',
		chipActive: 'border-rose-600 bg-rose-600 text-white',
		chipHover: 'hover:border-rose-300',
		chipSoft: 'border-rose-300 bg-rose-50 text-rose-900',
		dot: 'bg-rose-500',
		headerBg: 'from-rose-50/80 to-popover',
		statText: 'text-rose-700',
		tabActive: 'border-rose-500 text-rose-700',
		text: 'text-rose-700',
	},
	sky: {
		badge: 'border-sky-200 bg-sky-50 text-sky-800',
		chipActive: 'border-sky-600 bg-sky-600 text-white',
		chipHover: 'hover:border-sky-300',
		chipSoft: 'border-sky-300 bg-sky-50 text-sky-900',
		dot: 'bg-sky-500',
		headerBg: 'from-sky-50/80 to-popover',
		statText: 'text-sky-700',
		tabActive: 'border-sky-500 text-sky-800',
		text: 'text-sky-800',
	},
	violet: {
		badge: 'border-violet-200 bg-violet-50 text-violet-800',
		chipActive: 'border-violet-600 bg-violet-600 text-white',
		chipHover: 'hover:border-violet-300',
		chipSoft: 'border-violet-300 bg-violet-50 text-violet-900',
		dot: 'bg-violet-500',
		headerBg: 'from-violet-50/75 to-popover',
		statText: 'text-violet-700',
		tabActive: 'border-violet-500 text-violet-800',
		text: 'text-violet-800',
	},
}
