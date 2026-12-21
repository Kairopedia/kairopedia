import type { AppStoreListing } from '@kairopedia/schema'

import { EDITION_LABELS } from '@/lib/i18n'

// Apple Lookup (jp/us, 2026-12-21): same version and gameplay description.
// Match exact app IDs so newly added editions require a separate review.
const internationalByJapanId: Record<string, string> = {
	381477230: '396085661', // Game Dev Story
	444076836: '454679700', // Mega Mall Story
	456974922: '456976375', // Grand Prix Story
	469912340: '480941540', // Venture Towns
	491898792: '491899548', // Pocket League Story
	507401191: '507409247', // Epic Astro Story
	522309966: '530445196', // Dungeon Village
	543826363: '550067264', // Cafeteria Nipponica
	561416487: '562183957', // Pocket Clothier
	616589689: '627818916', // The Sushi Spinnery
	768620766: '792638268', // Ninja Village
	797449653: '802826167', // World Cruise Story
	830201595: '876290893', // Pocket Harvest
	872438427: '897038650', // Kairobotica
	897074671: '919429622', // The Pyraplex
	919916474: '929537562', // Magazine Mogul
	968351799: '973789555', // Biz Builder Delux
	1015802238: '1016330617', // Fish Pond Park
	1061873443: '1080973177', // Tennis Club Story
	1065470211: '1065791514', // The Ramen Sensei
	1077219776: '1077611503', // Anime Studio Story
	1089125950: '1121484538', // Station Manager
	1095919153: '1128326130', // Pocket Arcade Story
	1169417102: '1198161469', // March to a Million
	1181855507: '1201152224', // 8-Bit Farm
	1199832388: '1232097854', // Home Run High
}

export function getAppStoreEditions(listings: AppStoreListing[]) {
	return listings.filter((listing) => {
		const other = listings.find(item => item.id === internationalByJapanId[listing.id])
		return !other || listing.edition !== other.edition || listing.pricing !== other.pricing
			|| listing.inAppPurchases !== other.inAppPurchases
			|| listing.languages.length !== other.languages.length
			|| listing.languages.some(lang => !other.languages.includes(lang))
	}).sort((a, b) => Number(b.languages.includes('zh-Hans')) - Number(a.languages.includes('zh-Hans')))
}

function storeRegion({ storefronts }: AppStoreListing) {
	if (storefronts.includes('cn'))
		return '国区（雷霆代理）'
	if (storefronts.includes('us'))
		return '国际版'
	return storefronts.map(code => code === 'jp' ? '日区' : code === 'tw' ? '台区' : code.toUpperCase()).join(' / ')
}

export function storeTitle(listing: AppStoreListing) {
	const edition = listing.edition === 'standard' ? undefined : EDITION_LABELS[listing.edition]
	return [storeRegion(listing), listing.name, edition].filter(Boolean).join(' · ')
}
