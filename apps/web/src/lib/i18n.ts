import type { AccentColor, CatalogType, ComboRating, LocalizedText, OfficialSource, Platform } from '@kairopedia/schema'

import { formatNumber } from '@/lib/site'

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
	'mobile-jp': '功能机',
	'pc': 'PC',
	'ps4': 'PS4',
	'steam': 'Steam',
	'switch': 'Switch',
	'switch2': 'Switch 2',
	'web': 'Web',
	'xbox': 'Xbox',
}

export const PLATFORM_STORE_LABELS: Record<Platform, string> = {
	'android': 'Google Play',
	'ios': 'App Store',
	'mobile-jp': '功能机',
	'pc': 'PC',
	'ps4': 'PlayStation Store',
	'steam': 'Steam',
	'switch': 'Nintendo eShop',
	'switch2': 'Switch 2 eShop',
	'web': 'Web',
	'xbox': 'Xbox Store',
}

export const CATALOG_TYPE_LABELS: Record<CatalogType, string> = {
	activity: '活动',
	award: '奖项',
	character: '角色',
	club: '社团',
	commission: '委托开发',
	competition: '竞赛',
	console: '主机',
	creator: '外部创作者',
	customer: '顾客',
	dish: '料理',
	equipment: '装备',
	facility: '设施',
	furniture: '家具 / 装潢',
	genre: '类型',
	ingredient: '食材',
	item: '道具',
	job: '职业',
	mechanic: '玩法机制',
	monster: '怪物',
	office: '办公室',
	product: '商品',
	quest: '任务 / 委托',
	region: '地图 / 地区',
	research: '研究',
	rival: '竞争作品',
	school: '学校升级',
	skill: '技能',
	staff: '员工',
	theme: '内容 / 主题',
	training: '培训',
}

/** Numeric columns a catalog can carry, in the order they are shown. */
/** Stat columns in the order a given catalog should show them; others fall back to CATALOG_STAT_META. */
export const CATALOG_STAT_ORDER: Partial<Record<CatalogType, string[]>> = {
	commission: ['reward', 'researchData', 'deadline', 'program', 'scenario', 'graphics', 'sound'],
	creator: ['fee', 'program', 'scenario', 'graphics', 'sound'],
}

/** What an entry's `category` means in catalogs where "分类" would be too vague. */
export const CATALOG_CATEGORY_LABELS: Partial<Record<CatalogType, string>> = {
	console: '厂商',
	creator: '创作者类型',
	rival: '发行公司',
	staff: '初始职业',
}

/* eslint-disable perfectionist/sort-objects -- display order, not alphabetical */
export const CATALOG_STAT_META: Record<string, { label: string, suffix: string }> = {
	popularity: { label: '人气', suffix: '' },
	cost: { label: '开发费', suffix: ' G' },
	contractFee: { label: '定金', suffix: ' G' },
	salary: { label: '年薪', suffix: ' G' },
	power: { label: '体力', suffix: '' },
	program: { label: '编程', suffix: '' },
	scenario: { label: '编剧', suffix: '' },
	graphics: { label: '画面', suffix: '' },
	sound: { label: '作曲', suffix: '' },
	fee: { label: '费用', suffix: ' G' },
	powerCost: { label: '消耗体力', suffix: '' },
	devCost: { label: '开发费用', suffix: ' G' },
	license: { label: '许可证费用', suffix: ' G' },
	multiplier: { label: '类型内容费用', suffix: ' 倍' },
	staffLimit: { label: '职员上限', suffix: '' },
	moveCost: { label: '搬迁费用', suffix: ' G' },
	buildPrice: { label: '建造费', suffix: ' G' },
	upkeep: { label: '维护费', suffix: ' G' },
	size: { label: '尺寸', suffix: '' },
	rank: { label: '等级', suffix: '' },
	money: { label: '价格', suffix: ' G' },
	income: { label: '收入', suffix: ' G' },
	teachLV: { label: '教学等级', suffix: '' },
	level: { label: '等级', suffix: '' },
	score: { label: '分数', suffix: '' },
	value: { label: '效果值', suffix: '' },
	price: { label: '价格·小规模', suffix: ' G' },
	priceMedium: { label: '价格·中规模', suffix: ' G' },
	priceLarge: { label: '价格·大规模', suffix: ' G' },
	prize: { label: '奖金', suffix: ' G' },
	researchData: { label: '研究数据', suffix: '' },
	reward: { label: '报酬', suffix: ' G' },
	deadline: { label: '纳期', suffix: ' 周' },
}
/* eslint-enable perfectionist/sort-objects */

// Columns such as 图鉴号 or 原表 ID hold identifiers, which take no thousands separators.
const IDENTIFIER_COLUMN = /编号|序号|行号|图鉴号|ID|年份/

export function formatStatValue(value: number | string, columnLabel: string): string {
	return typeof value === 'number' && !IDENTIFIER_COLUMN.test(columnLabel) ? formatNumber(value) : String(value)
}

export const COMBO_RATING_LABELS: Record<ComboRating, string> = {
	bad: '不佳',
	creative: '独创',
	good: '不错',
	great: '杰作',
	normal: '普通',
	poor: '微妙',
}

/** Best first: the order ratings are listed and sorted in. */
export const COMBO_RATING_ORDER: ComboRating[] = ['great', 'good', 'creative', 'normal', 'poor', 'bad']

export const TAG_LABELS: Record<string, string> = {
	'classic': '经典代表',
	'collab': 'IP 联名',
	'culture': '创作娱乐',
	'f2p': '免费内购',
	'farm': '农牧自然',
	'food': '美食餐饮',
	'new-release': '近期新作',
	'online': '联网网游',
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

export const STOREFRONT_LABELS: Record<string, string> = {
	cn: '国区',
	jp: '日区',
	tw: '台区',
	us: '美区',
}

export const EDITION_LABELS: Record<'dx' | 'plus' | 'sp' | 'standard', string> = {
	dx: 'DX 版',
	plus: 'Apple Arcade +',
	sp: 'SP 版',
	standard: '标准版',
}

export const PRICING_LABELS: Record<'apple-arcade' | 'free' | 'paid', string> = {
	'apple-arcade': 'Apple Arcade',
	'free': '免费下载',
	'paid': '买断制',
}

export const LANGUAGE_LABELS: Record<string, string> = {
	'de': '德语',
	'en': '英语',
	'es': '西班牙语',
	'fr': '法语',
	'hi': '印地语',
	'id': '印尼语',
	'it': '意大利语',
	'ja': '日语',
	'ko': '韩语',
	'pt': '葡萄牙语',
	'ru': '俄语',
	'th': '泰语',
	'tr': '土耳其语',
	'zh-Hans': '简体中文',
	'zh-Hant': '繁体中文',
}

export const OFFICIAL_SOURCE_LABELS: Record<OfficialSource, string> = {
	'app-store': 'App Store',
	'google-play': 'Google Play',
	'kairosoft': '开罗官网',
	'steam': 'Steam',
}

export const OFFICIAL_LANG_LABELS: Record<'ja' | 'zh-Hans' | 'zh-Hant', string> = {
	'ja': '日文原文',
	'zh-Hans': '简体中文',
	'zh-Hant': '繁体中文',
}

export const SERIES_LABELS: Record<string, string> = {
	'cafeteria-nipponica': '吃货大食堂 / 餐厅系列',
	'dungeon-village': '冒险迷宫村系列',
	'game-dev-story': '游戏发展国系列',
	'game-shop-story': '游戏商店系列',
	'grand-prix-story': '冲刺！赛车物语系列',
	'hot-springs-story': '温泉物语系列',
	'kairo-adventure': '开罗大冒险系列',
	'manga-works': '漫画道场 / 奥之细道系列',
	'mega-mall-story': '百货商店物语系列',
	'oh-edo-towns': '大江户 / 平安京都市系列',
	'pocket-academy': '口袋学院系列',
	'pocket-league-story': '冠军足球物语系列',
	'the-furugiya': '古书店 / 书店物语系列',
	'the-ramen-sensei': '开罗拉面店系列',
	'zaibatsu-towns': '都市大亨 / 财阀都市系列',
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
