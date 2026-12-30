import type { APIRoute, GetStaticPaths } from 'astro'

import type { OgCard } from '@/lib/og'

import { getAllGames, hasComboPage } from '@/lib/data'
import { getOgCard } from '@/lib/og'
import { renderOgImage } from '@/lib/og-image'

export const getStaticPaths = (async () => {
	const cards = [getOgCard()]
	for (const bundle of await getAllGames()) {
		cards.push(getOgCard(bundle))
		if (hasComboPage(bundle)) {
			cards.push(getOgCard(bundle, 'combos'))
		}
	}
	return cards.map(card => ({ params: { slug: card.slug }, props: { card } }))
}) satisfies GetStaticPaths

export const GET: APIRoute<{ card: OgCard }> = async ({ props }) => {
	const png = await renderOgImage(props.card)
	return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } })
}
