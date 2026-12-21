import type { Game, Release } from '@kairopedia/schema'

import world from '../../../../content/guides/guides/kairo-game-world/catalog.json'
import { getAppStoreEditions, storeTitle } from '@/lib/app-store'
import { PLATFORM_LABELS, PRICING_LABELS } from '@/lib/i18n'
import snapshot from '@/lib/platform-stores.json'
import prices from '@/lib/store-prices.json'

// Verified 2026-12-21 against the linked releases: Steam supported_languages,
// Nintendo JP 対応言語, PlayStation JP 表示言語 and Xbox SupportedLanguages.
// KairoPark's Android directory lists Simplified Chinese packages separately
// from its full language lists. Google Play (US) supplies price and IAP labels.
// https://kairopark.jp/android/en/
interface StoreInfo {
	dx?: boolean
	languages?: string[]
	standalone?: boolean
	// https://switch-software-compatibility.nintendo.com/ja-JP/details/{id}
	switch2CompatibilityId?: string
	upgradePass?: string
}

export const priceDate = prices.date
const stale: Record<string, string> = prices.stale
export const markets = {
	CN: ['国区', '¥'],
	HK: ['港区', 'HK$'],
	JP: ['日区', 'JP¥'],
	TW: ['台区', 'NT$'],
	US: ['美区', 'US$'],
} as const

interface Quote { history: Record<string, number>, price: number, regular?: number }
export type StorePrices = Partial<Record<keyof typeof markets, Quote>>

export function priceDetails({ history, price, regular }: Quote, symbol: string) {
	const prior = Object.values(history).slice(0, -1)
	const low = Math.min(...prior)
	const record = !prior.length ? undefined : price < low ? '本站新低' : price === low ? '持平本站最低' : `本站最低 ${symbol}${low}`
	const saving = regular && regular > price ? `省 ${symbol}${Math.round((regular - price) * 100) / 100}` : undefined
	return { record, saving }
}

const listings: Record<string, StorePrices> = prices.listings
const taptap: Record<string, Quote & { name?: string, url: string }> = prices.taptap
const windows: Record<string, Quote & { id: string }> = prices.windows

type StoreRow = Release & StoreInfo & { edition?: string, iap?: boolean, isUpgrade?: boolean, prices?: StorePrices, pricing?: string, staleSince?: string, store?: string }

export function storePlatformLabel(item: StoreRow) {
	if (item.platform === 'pc' && item.store === 'Microsoft Store')
		return item.store
	if (item.isUpgrade)
		return 'Switch 2 升级包'
	if (item.platform === 'switch' || item.platform === 'switch2')
		return `${PLATFORM_LABELS[item.platform]} 版`
	if (item.platform === 'ps4')
		return 'PlayStation'
	return PLATFORM_LABELS[item.platform]
}

interface PlayListing extends StoreInfo {
	free: boolean
	iap?: boolean
	packageId: string
}

type Stores = { android?: PlayListing[] } & Partial<Record<Exclude<Release['platform'], 'android' | 'ios'>, StoreInfo>>
const stores: Record<string, Stores> = snapshot

export function getWorldPrice(gameId: string) {
	return world.games.find(item => item.game === gameId)?.coins
}

export function getStoreRows(game: Game) {
	const info = stores[game.id]
	const rows = game.releases.flatMap<StoreRow>((release) => {
		const { platform } = release
		if (platform === 'ios' && game.appStore.length) {
			return getAppStoreEditions(game.appStore).map(listing => ({
				date: listing.releaseDate,
				edition: storeTitle(listing),
				iap: listing.inAppPurchases,
				languages: listing.languages,
				platform,
				pricing: PRICING_LABELS[listing.pricing],
				url: release.url?.endsWith(`/id${listing.id}`) ? release.url : `https://apps.apple.com/app/id${listing.id}`,
			}))
		}
		if (!release.url)
			return release
		if (platform === 'ios')
			return release
		if (platform === 'android') {
			if (game.id === 'kairo-game-world')
				return { ...release, iap: true, languages: ['zh-Hans'], pricing: PRICING_LABELS.free, store: 'TapTap' }
			if (!info?.android)
				return release
			return info.android.map(({ dx, free, iap, languages, packageId }) => ({
				dx,
				iap,
				languages,
				platform,
				pricing: free ? '免费下载' : '付费下载',
				url: `https://play.google.com/store/apps/details?id=${packageId}`,
			}))
		}
		const row = { ...release, ...info?.[platform] }
		if (platform === 'switch2' && row.upgradePass) {
			return [row, {
				isUpgrade: true,
				languages: row.languages,
				platform,
				url: `https://store-jp.nintendo.com/item/software/${row.upgradePass}`,
			}]
		}
		return row
	})
	const android = taptap[game.id]
	if (android) {
		rows.push({
			edition: android.name ?? '国区',
			languages: ['zh-Hans'],
			platform: 'android',
			prices: { CN: android },
			staleSince: stale[android.url],
			store: 'TapTap',
			url: android.url,
		})
	}
	// The Chinese Microsoft offer allows Windows.Desktop only, not Xbox consoles.
	const desktop = windows[game.id]
	if (desktop) {
		const { id, ...quote } = desktop
		rows.push({
			platform: 'pc',
			prices: { CN: quote },
			staleSince: stale[id],
			store: 'Microsoft Store',
			url: `https://apps.microsoft.com/detail/${id}?hl=zh-CN&gl=CN`,
		})
	}
	return rows.map(row => row.url && listings[row.url] ? { ...row, prices: listings[row.url], staleSince: stale[row.url] } : row)
}
