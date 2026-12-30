// Renders catalog entry pages on demand, so they don't count against the Workers Free plan's 20,000 static asset files.
// Cloudflare serves static assets without running this Worker, and leaves it every path without one.
// The build moves the pages' shell, each game's part and data from dist/games/entry-shell to ./generated.
import type { Fields } from './fill.ts'

import { fill } from './fill.ts'
import shell from './generated/index.html?raw'

interface Env {
	ASSETS: { fetch: (request: Request) => Promise<Response> }
}

interface GameData {
	entries: Record<string, Fields>
	og: Fields
}

const parts = import.meta.glob<string>('./generated/*/index.html', { import: 'default', query: '?raw' })
// Parsing JSON text is about three times faster than evaluating it as an object literal, which matters on the Free plan's 10 ms of CPU.
const games = import.meta.glob<string>('./generated/*.json', { import: 'default', query: '?raw' })
const parsed = new Map<string, Promise<GameData>>()

function loadEntries(game: string) {
	const load = games[`./generated/${game}.json`]
	if (load && !parsed.has(game)) {
		parsed.set(game, load().then(text => JSON.parse(text) as GameData))
	}
	return parsed.get(game)
}

// public/_headers only applies to static assets.
const HEADERS = {
	'Cache-Control': 'public, max-age=0, must-revalidate',
	'Content-Type': 'text/html; charset=utf-8',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'SAMEORIGIN',
}

export default {
	async fetch(request: Request, env: Env) {
		const url = new URL(request.url)
		const [, game, type, id, slash] = /^\/games\/([\w-]+)\/catalog\/([\w-]+)\/([\w-]+)(\/?)$/.exec(url.pathname) ?? []
		const data = game && await loadEntries(game)
		const entry = data && data.entries[`${type}/${id}`]
		if (!entry || (request.method !== 'GET' && request.method !== 'HEAD')) {
			// Right after a deployment, a new file can be missing for a moment. public/_headers has browsers keep all
			// they get from /_astro for a year, so a 404 there is sent with the headers of the 404 page instead.
			const page = await env.ASSETS.fetch(new Request(new URL('/404', url)))
			return new Response(page.body, { headers: page.headers, status: 404 })
		}
		const path = `/games/${game}/catalog/${type}/${id}`
		if (slash) {
			return Response.redirect(new URL(path + url.search, url), 301)
		}
		const [, banner = '', main = ''] = (await parts[`./generated/${game}/index.html`]!()).split(/<!--(?:banner|main|end)-->/)
		const fields = { ...entry, ...data.og, catalogHref: `/games/${game}/catalog?type=${type}&entry=${id}`, type }
		const html = fill(shell, fields)
			.replaceAll('/games/entry-shell"', `${path}"`)
			// On the catalog page, the catalog table marks the current tab.
			.replace('<!--banner-->', () => fill(banner, fields).replace(`data-catalog-tab="${type}"`, `data-active="" $&`))
			.replace('<!--main-->', () => fill(main, fields))
		return new Response(request.method === 'HEAD' ? null : html, { headers: HEADERS })
	},
}
