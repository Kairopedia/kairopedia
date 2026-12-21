import assert from 'node:assert/strict'

import { describe, it } from 'vitest'

import { recordPrice, refresh, serialize } from '../scripts/store-prices.mjs'
import { priceDetails } from '@/lib/platform-stores.ts'

const now = new Date('2026-12-21T23:23:00Z')
const apple = 'https://apps.apple.com/app/id396085661'
const steam = 'https://store.steampowered.com/app/1847240/'
const old = {
	date: '2026-12-20',
	listings: {
		[apple]: { HK: { price: 8 }, JP: { price: 150 } },
		[steam]: { CN: { history: { '2026-12-20': 38 }, price: 38 } },
	},
	taptap: {},
	windows: {},
}

describe('price refresh', () => {
	it('distinguishes the first observation, a new low, a rebound and a repeat sale', () => {
		const sale = { price: 13.68, regular: 38 }
		const first = recordPrice(undefined, sale, '2026-12-20')
		assert.deepEqual(priceDetails(first, '¥'), { record: undefined, saving: '省 ¥24.32' })
		const rebound = recordPrice(first, { price: 38 }, '2026-12-21')
		assert.deepEqual(priceDetails(rebound, '¥'), { record: '本站最低 ¥13.68', saving: undefined })
		const repeat = recordPrice(rebound, sale, '2026-12-22')
		assert.equal(priceDetails(repeat, '¥').record, '持平本站最低')
		assert.deepEqual(recordPrice(repeat, sale, '2026-12-23'), repeat)
		const lower = recordPrice(repeat, { price: 12 }, '2026-12-23')
		assert.equal(priceDetails(lower, '¥').record, '本站新低')
		assert.deepEqual(recordPrice(lower, sale, '2026-12-23'), repeat)
	})

	it('preserves all regions of a failed comparison and its original date, then recovers', async () => {
		const load = (url) => {
			const query = new URL(url).searchParams
			if (query.get('country') === 'jp') {
				assert.equal(query.get('id'), '381477230')
				return JSON.stringify({ results: [{ currency: 'JPY', price: 500, trackId: 381477230 }] })
			}
			if (query.get('country') === 'hk')
				return JSON.stringify({ results: [{ currency: 'HKD', price: 28, trackId: 396085661 }] })
			const price = { currency: 'CNY', final: 1368, initial: 3800 }
			return JSON.stringify({ 1847240: { data: query.get('cc') === 'cn' ? { price_overview: price } : [], success: true } })
		}
		const missing = url => url.includes('country=jp') ? '{"results":[]}' : load(url)
		const first = await refresh(old, [steam], missing, now)
		assert.equal(first.date, '2026-12-22')
		assert.deepEqual(first.listings[apple], old.listings[apple])
		assert.deepEqual(first.listings[steam], { CN: { history: { '2026-12-20': 38, '2026-12-22': 13.68 }, price: 13.68, regular: 38 } })
		const second = await refresh(first, [steam], missing, new Date('2026-12-23'))
		assert.deepEqual(second.stale, { [apple]: old.date })
		const recovered = await refresh(second, [steam], load, new Date('2026-12-24'))
		assert.deepEqual(recovered.stale, {})
		assert.deepEqual(recovered.listings[apple], { HK: { history: { '2026-12-24': 28 }, price: 28 }, JP: { history: { '2026-12-24': 500 }, price: 500 } })
		assert.deepEqual(JSON.parse(serialize(recovered)), recovered)
	})

	it('rejects the wrong currency without dropping a valid sibling from the batch', async () => {
		const other = 'https://apps.apple.com/app/id123'
		const previous = { ...old, listings: { [apple]: { HK: { price: 8 } }, [other]: { HK: { price: 50 } } } }
		const next = await refresh(previous, [], () => JSON.stringify({
			results: [{ currency: 'HKD', price: 0, trackId: 123 }, { currency: 'USD', price: 1, trackId: 396085661 }],
		}), now)
		assert.deepEqual(next.stale, { [apple]: old.date })
		assert.equal(next.listings[apple].HK.price, 8)
		assert.equal(next.listings[other].HK.price, 0)
	})

	it('discovers a new Steam price without treating an unpriced region as free', async () => {
		const next = await refresh({ ...old, listings: {} }, [steam], url => JSON.stringify({
			1847240: { data: url.includes('cc=us') ? { price_overview: { currency: 'USD', final: 899, initial: 899 } } : [], success: true },
		}), now)
		assert.deepEqual(next.listings[steam], { US: { history: { '2026-12-22': 8.99 }, price: 8.99 } })
	})

	it('matches Nintendo editions by regional ID and ignores response order', async () => {
		const full = 'https://store-jp.nintendo.com/item/software/D70010000129232'
		const pass = 'https://store-jp.nintendo.com/item/software/D70050000074891'
		const previous = { ...old, listings: { [full]: { HK: { price: 140 } }, [pass]: { HK: { price: 30 } } } }
		const next = await refresh(previous, [], (url) => {
			assert.equal(new URL(url).searchParams.get('ids'), '70010000129234,70050000074896')
			return JSON.stringify({
				country: 'HK',
				personalized: false,
				prices: [
					{ regular_price: { currency: 'HKD', raw_value: '35' }, sales_status: 'onsale', title_id: 70050000074896 },
					{ regular_price: { currency: 'HKD', raw_value: '145' }, sales_status: 'onsale', title_id: 70010000129234 },
				],
			})
		}, now)
		assert.equal(next.listings[full].HK.price, 145)
		assert.equal(next.listings[pass].HK.price, 35)
	})

	it('does not turn a TapTap trial or network error into a free release', async () => {
		const url = 'https://www.taptap.cn/app/60334'
		const previous = { ...old, listings: {}, taptap: { game: { price: 12, url } } }
		const trial = await refresh(previous, [], () => `<link rel="canonical" href="${url}">官方入驻 雷霆 官方试玩 官方下载 "price":0`, now)
		assert.deepEqual(trial.stale, { [url]: old.date })
		const offline = await refresh(trial, [], () => {
			throw new Error('offline')
		}, now)
		assert.deepEqual(offline.taptap, previous.taptap)
		assert.deepEqual(offline.stale, trial.stale)
	})
})
