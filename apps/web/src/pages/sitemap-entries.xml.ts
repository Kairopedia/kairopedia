import type { APIRoute } from 'astro'

import { getCatalogGames, getCatalogGroups } from '@/lib/catalog-groups'
import { hasEntryPage } from '@/lib/entry-page'
import { SITE } from '@/lib/site'

// The sitemap integration only lists prerendered pages, so the entry pages the edge Worker renders get their own.
export const GET: APIRoute = async () => {
	const games = await getCatalogGames()
	const urls = games.flatMap(bundle => getCatalogGroups(bundle).flatMap(group =>
		group.rows.filter(hasEntryPage).map(row => `<url><loc>${SITE.url}${group.pagePath}${row.id}</loc></url>`),
	))
	return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`, {
		headers: { 'Content-Type': 'application/xml' },
	})
}
