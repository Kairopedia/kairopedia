import type { APIRoute } from 'astro'

import type { SearchGroup } from '@/lib/entry-search'

import { getAllGames, getSearchAliases, isBasicInfoOnlyGame } from '@/lib/data'
import { CATALOG_TYPE_LABELS, pickText } from '@/lib/i18n'

export const GET: APIRoute = async () => {
	const games = await getAllGames()
	const index: SearchGroup[] = games
		.filter(({ game }) => !isBasicInfoOnlyGame(game))
		.flatMap(({ catalogs, game }) =>
			game.catalogTypes.flatMap((type): SearchGroup[] => {
				const catalog = catalogs[type]
				if (!catalog) {
					return []
				}
				const groups = Map.groupBy(catalog.items, item => pickText(item.names))
				return [{
					entries: Array.from(groups, ([name, items]) => {
						const keywords = items.flatMap((row, i) => [row.names.ja, row.names.en, i ? row.id : undefined, ...getSearchAliases(row)])
						return [items[0]!.id, name, keywords.filter(Boolean).join(' '), items.length]
					}),
					game: game.id,
					gameName: pickText(game.names),
					type,
					typeLabel: catalog.label ?? CATALOG_TYPE_LABELS[type],
				}]
			}),
		)
	return Response.json(index)
}
