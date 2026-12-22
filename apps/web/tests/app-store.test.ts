import type { AppStoreListing } from '@kairopedia/schema'

import assert from 'node:assert/strict'

import { loadAllGames } from '@kairopedia/data'
import { describe, it } from 'vitest'

import { getAppStoreEditions } from '@/lib/app-store.ts'
import { getPlatformBadges } from '@/lib/data.ts'
import { getStoreRows, getWorldPrice, storePlatformLabel } from '@/lib/platform-stores.ts'
import prices from '@/lib/store-prices.json'

// Loading every game takes seconds on a slow CI runner, so the tests share one copy.
const games = await loadAllGames()

const jp: AppStoreListing = {
	edition: 'standard',
	id: '522309966',
	inAppPurchases: false,
	languages: ['ja', 'zh-Hans'],
	pricing: 'paid',
	releaseDate: '2012-05-02',
	storefronts: ['jp'],
}
const international = { ...jp, id: '530445196', languages: ['zh-Hans', 'ja'], releaseDate: '2012-06-04', storefronts: ['tw', 'us'] }

describe('app Store editions', () => {
	it('keeps the international listing for a reviewed pair, independent of release order', () => {
		assert.deepEqual(getAppStoreEditions([jp, international]), [international])
		assert.deepEqual(getAppStoreEditions([international, jp]), [international])
		assert.deepEqual(getAppStoreEditions([jp]), [jp])
	})

	it('keeps unreviewed or materially different versions separate', () => {
		for (const change of [{ id: '1' }, { languages: ['ja'] }, { inAppPurchases: true }, { pricing: 'free' as const }, { edition: 'dx' as const }]) {
			assert.equal(getAppStoreEditions([{ ...jp, ...change }, international]).length, 2)
		}
	})
})

describe('platform store rows', () => {
	const rows = async (id: string) => {
		const { game } = games.find(bundle => bundle.game.id === id)!
		return getStoreRows(game)
	}

	it('groups paired badges regardless of order without discarding standalone releases', () => {
		const original = { platform: 'switch' as const }
		const second = { platform: 'switch2' as const }
		assert.deepEqual(getPlatformBadges({ releases: [second, original] }), [original])
		assert.deepEqual(getPlatformBadges({ releases: [second] }), [second])
	})

	it('distinguishes backward compatibility, upgrades and independent releases', async () => {
		const game = await rows('game-dev-story')
		const editions = game.filter(row => row.platform === 'switch2')
		assert.deepEqual(editions.map(row => [storePlatformLabel(row), row.url]), [
			['Switch 2 版', 'https://store-jp.nintendo.com/item/software/D70010000129232'],
			['Switch 2 升级包', 'https://store-jp.nintendo.com/item/software/D70050000074891'],
		])
		assert.ok(editions[1].languages?.includes('zh-Hans'))
		assert.deepEqual(editions[1].languages, editions[0].languages)
		const original = game.find(row => row.platform === 'switch')!
		assert.ok(original.switch2CompatibilityId)
		assert.equal(storePlatformLabel(original), 'Switch 版')
		assert.equal(storePlatformLabel(game.find(row => row.platform === 'ps4')!), 'PlayStation')
		const independent = (await rows('one-piece-grand-gourmet')).filter(row => row.platform === 'switch2')
		assert.equal(independent.length, 1)
		const [standalone] = independent
		assert.equal(standalone.standalone, true)
		assert.equal(storePlatformLabel(standalone), 'Switch 2 版')
	})

	it('links iOS editions directly with their own language and purchase information', async () => {
		const ios = (await rows('bonbon-cakery')).filter(row => row.platform === 'ios')
		assert.deepEqual(ios.map(row => [row.edition, row.url, row.iap, row.languages?.includes('zh-Hans')]), [
			['国际版', 'https://apps.apple.com/app/id1080636823', true, true],
			['国区（雷霆代理）', 'https://apps.apple.com/app/id6456750465', false, true],
			['日区', 'https://apps.apple.com/app/id1080636293', true, false],
		])
	})

	it('distinguishes free collection entries from missing games and independent editions', async () => {
		assert.equal(getWorldPrice('game-dev-story'), 12)
		assert.equal(getWorldPrice('demon-castle-story'), 18)
		assert.equal(getWorldPrice('dream-town-story'), 0)
		assert.equal(getWorldPrice('the-ramen-sensei-2'), 0)
		assert.equal(getWorldPrice('dream-town-island'), undefined)
		assert.equal(getWorldPrice('kairo-game-world'), undefined)
		assert.equal(games.filter(({ game }) => getWorldPrice(game.id) !== undefined).length, 15)
	})

	it('links the mainland collection to the Chinese App Store and TapTap', async () => {
		const world = await rows('kairo-game-world')
		assert.deepEqual(world.map(row => [row.platform, row.url, row.store]), [
			['ios', 'https://apps.apple.com/cn/app/id6738083926', undefined],
			['android', 'https://www.taptap.cn/app/520942', 'TapTap'],
		])
		assert.ok(world.every(row => row.iap && row.pricing === '免费下载' && row.languages?.includes('zh-Hans')))
	})

	it('links each Android edition to its own package without assuming DX means paid', async () => {
		const arcade = (await rows('pocket-arcade-story')).filter(row => row.platform === 'android')
		assert.deepEqual(arcade.map(row => [row.url, row.pricing, !!row.dx, !!row.iap]), [
			['https://play.google.com/store/apps/details?id=net.kairosoft.android.gamecenter_en', '付费下载', false, false],
			['https://play.google.com/store/apps/details?id=net.kairosoft.android.gamecenterdx', '免费下载', true, true],
		])
	})

	it('keeps regional prices with the exact edition, including upgrades and desktop-only offers', async () => {
		const game = await rows('game-dev-story')
		assert.deepEqual(game.filter(row => row.platform === 'switch2').map(row => row.prices), [
			prices.listings['https://store-jp.nintendo.com/item/software/D70010000129232'],
			prices.listings['https://store-jp.nintendo.com/item/software/D70050000074891'],
		])
		assert.equal(game.find(row => row.platform === 'xbox')?.prices?.CN, undefined)
		assert.equal(storePlatformLabel(game.find(row => row.platform === 'steam')!), 'Steam')
		assert.equal(storePlatformLabel(game.find(row => row.platform === 'pc')!), 'Microsoft Store')
		assert.equal(game.find(row => row.store === 'Microsoft Store')?.prices?.CN?.price, prices.windows['game-dev-story'].price)
		assert.deepEqual(game.find(row => row.platform === 'steam')?.prices, prices.listings['https://store.steampowered.com/app/1847240/'])
		assert.equal(game.find(row => row.pricing === '订阅制')?.prices, undefined)
	})

	it('separates mainland Android listings from Play and excludes trials', async () => {
		const android = (await rows('8-bit-farm')).filter(row => row.platform === 'android')
		assert.equal(android.find(row => row.store === 'TapTap')?.prices?.CN?.price, prices.taptap['8-bit-farm'].price)
		assert.equal(android.find(row => row.url?.includes('play.google.com'))?.prices?.CN, undefined)
		assert.equal((await rows('kingdom-adventurers')).find(row => row.store === 'TapTap')?.prices?.CN?.price, prices.taptap['kingdom-adventurers'].price)
		assert.ok(!(await rows('bonbon-cakery')).some(row => row.store === 'TapTap'))
	})

	it('keeps language support specific to each store', async () => {
		const games = await rows('pocket-academy-2')
		const ps4 = games.find(row => row.platform === 'ps4')!
		assert.ok(ps4.languages)
		assert.ok(ps4.languages.includes('zh-Hans'))
		assert.ok(!ps4.languages.includes('zh-Hant'))
		assert.ok(games.find(row => row.platform === 'switch')?.languages?.includes('zh-Hant'))
		assert.equal((await rows('venture-towns')).find(row => row.platform === 'ps4')?.languages, undefined)
	})
})
