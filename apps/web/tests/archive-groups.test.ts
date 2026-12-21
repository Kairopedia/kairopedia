import assert from 'node:assert/strict'

import { loadAllGames } from '@kairopedia/data'
import { describe, it } from 'vitest'

import { getGameArchiveGroup, isBasicInfoOnlyGame, isNonZhHansGame, isRetroGame } from '@/lib/data.ts'

describe('game archive groups', () => {
	it('classifies retro, unlocalized, and main games from releases and appStore languages', () => {
		const retroPc = {
			appStore: [],
			releases: [{ platform: 'pc' as const }],
		}
		assert.equal(isRetroGame(retroPc), true)
		assert.equal(isNonZhHansGame(retroPc), false)
		assert.equal(isBasicInfoOnlyGame(retroPc), true)
		assert.equal(getGameArchiveGroup(retroPc), 'retro')

		const retroMobileJp = {
			appStore: [],
			releases: [{ platform: 'pc' as const }, { platform: 'mobile-jp' as const }],
		}
		assert.equal(getGameArchiveGroup(retroMobileJp), 'retro')

		const releasedJpOnly = {
			appStore: [{ edition: 'standard' as const, id: '1', inAppPurchases: false, languages: ['ja'], pricing: 'paid' as const, releaseDate: '2022-08-23', storefronts: ['jp' as const] }],
			releases: [{ platform: 'android' as const }, { platform: 'ios' as const }],
		}
		assert.equal(isRetroGame(releasedJpOnly), false)
		assert.equal(isNonZhHansGame(releasedJpOnly), true)
		assert.equal(isBasicInfoOnlyGame(releasedJpOnly), true)
		assert.equal(getGameArchiveGroup(releasedJpOnly), 'unlocalized')

		const releasedEnJa = {
			appStore: [
				{ edition: 'standard' as const, id: '1', inAppPurchases: false, languages: ['ja'], pricing: 'paid' as const, releaseDate: '2015-07-14', storefronts: ['jp' as const] },
				{ edition: 'sp' as const, id: '2', inAppPurchases: true, languages: ['en', 'ja'], pricing: 'free' as const, releaseDate: '2015-07-14', storefronts: ['us' as const] },
			],
			releases: [{ platform: 'android' as const }, { platform: 'ios' as const }],
		}
		assert.equal(isNonZhHansGame(releasedEnJa), true)
		assert.equal(getGameArchiveGroup(releasedEnJa), 'unlocalized')

		const releasedWithZhHans = {
			appStore: [
				{ edition: 'standard' as const, id: '1', inAppPurchases: false, languages: ['ja'], pricing: 'paid' as const, releaseDate: '2020-01-01', storefronts: ['jp' as const] },
				{ edition: 'dx' as const, id: '2', inAppPurchases: false, languages: ['zh-Hans', 'en'], pricing: 'paid' as const, releaseDate: '2020-02-01', storefronts: ['cn' as const] },
			],
			releases: [{ platform: 'android' as const }, { platform: 'ios' as const }],
		}
		assert.equal(isRetroGame(releasedWithZhHans), false)
		assert.equal(isNonZhHansGame(releasedWithZhHans), false)
		assert.equal(isBasicInfoOnlyGame(releasedWithZhHans), false)
		assert.equal(getGameArchiveGroup(releasedWithZhHans), 'main')

		const unreleased = {
			appStore: [],
			releases: [{ platform: 'steam' as const }, { platform: 'ios' as const }],
		}
		assert.equal(isRetroGame(unreleased), false)
		assert.equal(isNonZhHansGame(unreleased), false)
		assert.equal(isBasicInfoOnlyGame(unreleased), false)
		assert.equal(getGameArchiveGroup(unreleased), 'main')
	})

	it('splits the live dataset into 78 main, 8 unlocalized, and 16 retro games', async () => {
		const bundles = await loadAllGames()
		const retroIds = bundles.filter(bundle => isRetroGame(bundle.game)).map(bundle => bundle.game.id)
		const unlocalizedIds = bundles
			.filter(bundle => isNonZhHansGame(bundle.game))
			.map(bundle => bundle.game.id)
			.toSorted()
		const mainIds = bundles.filter(bundle => !isBasicInfoOnlyGame(bundle.game)).map(bundle => bundle.game.id)

		assert.equal(retroIds.length, 16)
		assert.deepEqual(unlocalizedIds, [
			'after-school-fighter-club',
			'cargo-harbor',
			'fish-pond-park',
			'friends-talent-agency',
			'royal-gallery-academy',
			'thrift-store-story',
			'waiwai-game-shop',
			'wakuwaku-manga-dojo',
		])
		assert.equal(mainIds.includes('kochikame-shopping-street'), true)
		assert.ok(mainIds.includes('kairo-game-world'))
		assert.equal(mainIds.length, 78)

		const onlineIds = bundles
			.filter(bundle => bundle.game.tags.includes('online'))
			.map(bundle => bundle.game.id)
			.toSorted()
		const f2pIds = bundles
			.filter(bundle => bundle.game.tags.includes('f2p'))
			.map(bundle => bundle.game.id)
			.toSorted()

		assert.deepEqual(onlineIds, [
			'grand-prix-story-2',
			'kingdom-adventurers',
			'quest-town-saga',
			'skyforce-unite',
			'social-dev-story',
			'the-ramen-sensei-2',
		])
		assert.deepEqual(f2pIds, [
			'bonbon-cakery',
			'dream-town-story',
			'magicians-saga',
			'pocket-league-story-2',
		])
		assert.equal(onlineIds.every(id => mainIds.includes(id)), true)
		assert.equal(f2pIds.every(id => mainIds.includes(id)), true)
	})
})
