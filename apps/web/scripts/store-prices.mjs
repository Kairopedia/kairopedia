// Refresh reviewed listings only. Never derive one edition's price from another.
import assert from 'node:assert/strict'
import { glob, readFile, rename, writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'

import ids from './price-ids.json' with { type: 'json' }

const currencies = { CN: 'CNY', HK: 'HKD', JP: 'JPY', TW: 'TWD', US: 'USD' }
const locales = { HK: 'zh-hant-hk', JP: 'ja-jp', TW: 'zh-hant-tw', US: 'en-us' }

function quote(region, currency, price, regular = price) {
	assert.equal(currency, currencies[region])
	assert.ok(Number.isFinite(price) && price >= 0 && Number.isFinite(regular) && regular >= price)
	return regular > price ? { price, regular } : { price }
}

function decimal(value) {
	assert.match(String(value), /^\d+(?:\.\d+)?$/)
	return Number(value)
}

function product(html) {
	return JSON.parse(html.match(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1])
}

function microsoft(data, id, region, now) {
	const game = data.Products.find(item => item.ProductId === id)
	const platform = region === 'CN' ? 'Windows.Desktop' : 'Windows.Xbox'
	const offers = game.DisplaySkuAvailabilities.flatMap(sku => sku.Availabilities).filter(({ Actions, Conditions, Markets }) =>
		Actions.includes('Purchase') && Markets.includes(region)
		&& Conditions.ClientConditions.AllowedPlatforms.some(item => item.PlatformName === platform)
		&& Date.parse(Conditions.StartDate) <= now && now < Date.parse(Conditions.EndDate))
	assert.equal(offers.length, 1)
	const price = offers[0].OrderManagementData.Price
	return quote(region, price.CurrencyCode, price.ListPrice, price.MSRP)
}

function playStation(html, sku, region) {
	const game = product(html)
	assert.equal(game.sku, sku)
	const [, regular, current, currency] = html.match(/"basePriceValue":(\d+),"discountedValue":(\d+),"currencyCode":"(\w+)"[^{}]*"isTiedToSubscription":false/)
	const divisor = region === 'JP' ? 1 : 100
	assert.equal(currency, game.offers.priceCurrency)
	assert.equal(Number(current) / divisor, game.offers.price)
	return quote(region, currency, game.offers.price, Number(regular) / divisor)
}

function tapTap(html, url) {
	assert.ok(html.includes(`rel="canonical" href="${url}"`) && html.includes('官方入驻') && html.includes('雷霆') && !html.includes('官方试玩'))
	const amounts = [...html.matchAll(/> *¥([\d.]+)</g)].map(match => decimal(match[1]))
	if (amounts.length === 0) {
		assert.ok(html.includes('官方下载') && html.includes('"price":0'))
		return { price: 0 }
	}
	assert.ok(html.includes('正版购买') && amounts.length >= 2 && new Set(amounts).size === 1)
	return { price: amounts[0] }
}

function nintendo(data, id, region, now) {
	assert.equal(data.country, region)
	assert.equal(data.personalized, false)
	const item = data.prices.find(entry => String(entry.title_id) === id)
	assert.equal(item.sales_status, 'onsale')
	const { discount_price: sale, regular_price: base } = item
	if (sale) {
		assert.equal(base.currency, sale.currency)
		assert.ok(Date.parse(sale.start_datetime) <= now && now <= Date.parse(sale.end_datetime))
	}
	return quote(region, base.currency, decimal((sale ?? base).raw_value), decimal(base.raw_value))
}

// These APIs accept product IDs in batches. Response order is not guaranteed.
const stores = {
	'apple.com': {
		id: (url, region) => (region === 'JP' && ids.appleJP[url]) || url.split('/id')[1],
		read(data, id, region) {
			const app = data.results.find(item => String(item.trackId) === id)
			return quote(region, app.currency, app.price)
		},
		url: (region, keys) => `https://itunes.apple.com/lookup?country=${region.toLowerCase()}&id=${keys}`,
	},
	'microsoft.com': {
		id: url => url.split('/').pop().toUpperCase(),
		read: microsoft,
		url: (region, keys) => `https://displaycatalog.mp.microsoft.com/v7.0/products?market=${region}&languages=en-us&bigIds=${keys}`,
	},
	'nintendo.com': {
		id: (url, region) => ids.nintendo[url][region],
		read: nintendo,
		url: (region, keys) => `https://api.ec.nintendo.com/v1/price?country=${region}&lang=${region === 'JP' ? 'ja' : region === 'US' ? 'en' : 'zh'}&ids=${keys}`,
	},
	'steampowered.com': {
		id: url => url.split('/app/')[1].split('/')[0],
		read(data, id, region) {
			assert.ok(data[id].success)
			const price = data[id].data.price_overview
			if (!price)
				return undefined
			return quote(region, price.currency, decimal(price.final) / 100, decimal(price.initial) / 100)
		},
		url: (region, keys) => `https://store.steampowered.com/api/appdetails?appids=${keys}&cc=${region.toLowerCase()}&filters=price_overview`,
	},
}

async function request(url) {
	const response = await fetch(url, { signal: AbortSignal.timeout(20000) })
	if (!response.ok)
		throw new Error(`HTTP ${response.status}`)
	return response.text()
}

// One closing price per Shanghai calendar day, retaining only change points.
export function recordPrice(old, value, date) {
	const history = { ...old?.history }
	delete history[date]
	if (Object.values(history).at(-1) !== value.price)
		history[date] = value.price
	return { ...value, history }
}

export async function refresh(previous, steamUrls, load = request, now = new Date()) {
	const next = structuredClone(previous)
	next.date = now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' })
	assert.ok(next.date >= previous.date, 'Cannot backdate prices')
	next.stale = {}
	const tasks = []
	const batches = new Map()
	const results = new Map()
	function schedule(url, key, region, read) {
		tasks.push({ read: data => results.set(`${key}:${region}`, read(data)), url })
	}
	const targets = { ...previous.listings }
	for (const url of steamUrls)
		targets[url] ??= {}
	for (const [url, regions] of Object.entries(targets)) {
		const host = new URL(url).hostname.split('.').slice(-2).join('.')
		for (const region of Object.keys(host === 'steampowered.com' ? currencies : regions)) {
			if (host === 'google.com') {
				schedule(`${url}&gl=${region}&hl=en`, url, region, (html) => {
					const app = product(html)
					assert.equal(new URL(app.url).searchParams.get('id'), new URL(url).searchParams.get('id'))
					assert.equal(app.offers.length, 1)
					const [offer] = app.offers
					assert.ok(offer.availability.endsWith('/InStock'))
					return quote(region, offer.priceCurrency, decimal(offer.price))
				})
			}
			else if (host === 'playstation.com') {
				const { concept, us } = ids.playstation[url]
				schedule(`https://store.playstation.com/${locales[region]}/concept/${concept}`, url, region, html => playStation(html, region === 'US' ? us : url.split('/').pop(), region))
			}
			else {
				const id = stores[host].id(url, region)
				assert.ok(id)
				const key = `${host}:${region}`
				if (!batches.has(key))
					batches.set(key, [])
				batches.get(key).push({ id, url })
			}
		}
	}
	for (const item of Object.values(previous.taptap))
		schedule(item.url, item.url, 'CN', html => tapTap(html, item.url))
	batches.set('microsoft.com:CN', Object.values(previous.windows).map(({ id }) => ({ id, url: id })))
	for (const [key, items] of batches) {
		const [host, region] = key.split(':')
		const store = stores[host]
		const size = host === 'apple.com' ? 45 : 15
		for (let i = 0; i < items.length; i += size) {
			const batch = items.slice(i, i + size)
			const url = store.url(region, batch.map(item => item.id).join(','))
			tasks.push({ read(text) {
				const data = JSON.parse(text)
				for (const { id, url } of batch) {
					try {
						results.set(`${url}:${region}`, store.read(data, id, region, now))
					}
					catch (error) {
						console.warn(id, region, error.message)
					}
				}
			}, url })
		}
	}
	const queue = tasks.values()
	await Promise.all(Array.from({ length: 4 }, async () => {
		for (const { read, url } of queue) {
			// Some stores return a temporary error page with HTTP 200.
			for (let attempt = 0; ; attempt++) {
				try {
					read(await load(url))
					break
				}
				catch (error) {
					if (attempt === 2) {
						console.warn(url, error.message)
						break
					}
					if (load === request)
						await delay(2000 * (attempt + 1))
				}
			}
			if (load === request)
				await delay(650)
		}
	}))

	// Keep each comparison on one date, including when just one region fails.
	function update(key, old, regions) {
		const entries = regions.map(region => [region, results.get(`${key}:${region}`)])
		if (entries.some(([region, value]) => !value && old[region])) {
			next.stale[key] = previous.stale?.[key] ?? previous.date
			return old
		}
		return Object.fromEntries(entries.filter(([, value]) => value).map(([region, value]) => [region, recordPrice(old[region], value, next.date)]))
	}
	for (const [url, old] of Object.entries(targets)) {
		const values = update(url, old, Object.keys(steamUrls.includes(url) ? currencies : old))
		if (Object.keys(values).length)
			next.listings[url] = values
	}
	for (const item of [...Object.values(next.taptap), ...Object.values(next.windows)]) {
		const { CN } = update(item.url ?? item.id, { CN: item }, ['CN'])
		if (CN !== item) {
			delete item.regular
			Object.assign(item, CN)
		}
	}
	return next
}

// Keep each listing on one line so a sale produces a small, reviewable diff.
function inline(value) {
	if (typeof value !== 'object')
		return JSON.stringify(value)
	return `{ ${Object.entries(value).map(([key, entry]) => `${JSON.stringify(key)}: ${inline(entry)}`).join(', ')} }`
}

export function serialize(snapshot) {
	const sections = ['stale', 'listings', 'taptap', 'windows'].map((section) => {
		const rows = Object.entries(snapshot[section]).map(([key, value]) => `\t\t${JSON.stringify(key)}: ${inline(value)}`)
		return `\t"${section}": {${rows.length ? `\n${rows.join(',\n')}\n\t` : ''}}`
	})
	return `{\n\t"date": "${snapshot.date}",\n${sections.join(',\n')}\n}\n`
}

if (import.meta.main) {
	const path = new URL('../src/lib/store-prices.json', import.meta.url)
	const previous = JSON.parse(await readFile(path, 'utf8'))
	const games = new URL('../../../packages/data/games/', import.meta.url)
	const steam = []
	for await (const file of glob('*/game.json', { cwd: games })) {
		const game = JSON.parse(await readFile(new URL(file, games), 'utf8'))
		for (const release of game.releases.filter(item => item.platform === 'steam' && item.url))
			steam.push(release.url)
	}
	const next = await refresh(previous, steam.sort())
	const stale = Object.keys(next.stale)
	console.log(`${next.date}: ${stale.length} listings kept their previous prices.`, stale)
	const total = Object.keys(previous.listings).length + Object.keys(previous.windows).length + Object.keys(previous.taptap).length
	assert.ok(stale.length < total, 'No confirmed prices. Not writing the snapshot.')
	const temp = new URL(`${path.href}.tmp`)
	await writeFile(temp, serialize(next))
	await rename(temp, path)
}
