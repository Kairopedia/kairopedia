import type { AppStoreListing } from '@kairopedia/schema'

import assert from 'node:assert/strict'

import { loadAllGames } from '@kairopedia/data'
import { describe, it } from 'vitest'

import { getAppStoreEditions } from '@/lib/app-store.ts'
import { getPlatformBadges } from '@/lib/data.ts'
import { getStoreRows, storePlatformLabel } from '@/lib/platform-stores.ts'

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
		const { game } = (await loadAllGames()).find(bundle => bundle.game.id === id)!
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

	it('links each Android edition to its own package without assuming DX means paid', async () => {
		const arcade = (await rows('pocket-arcade-story')).filter(row => row.platform === 'android')
		assert.deepEqual(arcade.map(row => [row.url, row.pricing, !!row.dx, !!row.iap]), [
			['https://play.google.com/store/apps/details?id=net.kairosoft.android.gamecenter_en', '付费下载', false, false],
			['https://play.google.com/store/apps/details?id=net.kairosoft.android.gamecenterdx', '免费下载', true, true],
		])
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
