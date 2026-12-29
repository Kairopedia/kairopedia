import type { GameBundle } from '@kairopedia/data'
import type { APIRoute, GetStaticPaths } from 'astro'

import { getCatalogGames, getCatalogGroups } from '@/lib/catalog-groups'
import { hasEntryPage } from '@/lib/entry-page'
import { formatStatValue, pickText } from '@/lib/i18n'
import { getOgCard } from '@/lib/og'
import { formatNumber } from '@/lib/site'

// The fields that fill a game's entry pages, keyed by `type/id`. See [game].astro, and the edge Worker for `catalogHref` and `type`.
export const getStaticPaths = (async () => {
	const games = await getCatalogGames()
	return games.map(bundle => ({
		params: { game: bundle.game.id },
		props: { bundle },
	}))
}) satisfies GetStaticPaths

function sentence(text: string) {
	return /[。！？!?.…）)」]$/.test(text) ? text : `${text}。`
}

export const GET: APIRoute<{ bundle: GameBundle }> = ({ props: { bundle } }) => {
	const gameName = pickText(bundle.game.names)
	const entries = getCatalogGroups(bundle).flatMap(group => group.rows.filter(hasEntryPage).map((row) => {
		// Entries that share a name are told apart the way the catalog tells them apart.
		const variant = row.variant && !row.variant.startsWith('#') && row.variant !== row.category ? row.variant : undefined
		const label = variant ? `${row.name}（${variant}）` : row.name
		const summary = [`${gameName}${group.typeLabel}「${label}」。`, row.unlock && sentence(`解锁方式：${row.unlock}`), row.description && sentence(row.description)]
			.filter(Boolean)
			.join('')
		return [`${group.type}/${row.id}`, {
			altNames: row.altNames,
			category: row.category,
			comboCount: row.total && formatNumber(row.total),
			comboHref: row.total && group.comboPath + row.id,
			comment: row.editorComment?.text,
			description: row.description,
			editions: row.editions,
			image: row.image?.src,
			imageHeight: row.image?.height,
			imageWidth: row.image?.width,
			name: row.name,
			note: row.note,
			otherNames: row.otherNames,
			plannerHref: row.placeable && group.plannerPath + row.id,
			stats: group.stats.flatMap(({ key, label: statLabel, suffix }) => {
				const value = row.stats[key]
				return value === undefined || value === '' ? [] : [{ label: statLabel, value: `${formatStatValue(value, statLabel)}${suffix}` }]
			}),
			summary: summary.length > 150 ? `${summary.slice(0, 149)}…` : summary,
			title: row.unlock ? `${label}怎么解锁 · ${gameName}` : `${label}（${group.typeLabel}）· ${gameName}`,
			typeLabel: group.typeLabel,
			unlock: row.unlock,
			variant,
		}]
	}))
	// Every entry shares its game's image and alt text. Store them only once per game.
	const { slug, subtitle, title } = getOgCard(bundle)
	return Response.json({
		entries: Object.fromEntries(entries),
		og: { ogSlug: slug, ogSubtitle: subtitle, ogTitle: title },
	})
}
