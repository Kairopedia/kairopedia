import type { Game, Release } from '@kairopedia/schema'

import { getAppStoreEditions, storeTitle } from '@/lib/app-store'
import { PLATFORM_LABELS, PRICING_LABELS } from '@/lib/i18n'
import snapshot from '@/lib/platform-stores.json'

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

type StoreRow = Release & StoreInfo & { edition?: string, iap?: boolean, isUpgrade?: boolean, pricing?: string }

export function storePlatformLabel(item: StoreRow) {
	if (item.isUpgrade)
		return 'Switch 2 升级包'
	if (item.platform === 'switch' || item.platform === 'switch2')
		return `${PLATFORM_LABELS[item.platform]} 版`
	if (item.platform === 'ps4')
		return 'PlayStation'
	return item.platform === 'steam' ? 'PC' : PLATFORM_LABELS[item.platform]
}

interface PlayListing extends StoreInfo {
	free: boolean
	iap?: boolean
	packageId: string
}

type Stores = { android?: PlayListing[] } & Partial<Record<Exclude<Release['platform'], 'android' | 'ios'>, StoreInfo>>
const stores: Record<string, Stores> = snapshot

export function getStoreRows(game: Game) {
	const info = stores[game.id]
	return game.releases.flatMap<StoreRow>((release) => {
		const { platform } = release
		if (platform === 'ios' && game.appStore.length) {
			return getAppStoreEditions(game.appStore).map(listing => ({
				date: listing.releaseDate,
				edition: storeTitle(listing),
				iap: listing.inAppPurchases,
				languages: listing.languages,
				platform,
				pricing: PRICING_LABELS[listing.pricing],
				url: `https://apps.apple.com/app/id${listing.id}`,
			}))
		}
		if (!release.url)
			return release
		if (platform === 'ios')
			return release
		if (platform === 'android') {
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
}
