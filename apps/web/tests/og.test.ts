import assert from 'node:assert/strict'

import sharp from 'sharp'
import { it } from 'vitest'

import { renderOgImage } from '@/lib/og-image'
import { getStaticPaths } from '@/pages/og/[...slug].png'

it('publishes distinct game and combo previews even without the private artwork', async () => {
	const paths = await getStaticPaths()
	const cards = new Map(paths.map(({ params, props }) => [params.slug, props.card]))
	assert.equal(cards.size, paths.length)
	assert.ok(cards.has('site'))
	// This game has combo data, but only its archive profile is public.
	assert.ok(cards.has('games/cargo-harbor'))
	assert.ok(!cards.has('games/cargo-harbor/combos'))

	const game = cards.get('games/hot-springs-story')
	const combos = cards.get('games/hot-springs-story/combos')
	assert.ok(game && combos)
	assert.equal(game.title, '温泉物语')
	assert.match(game.subtitle ?? '', /条图鉴/)
	assert.match(combos.subtitle ?? '', /设施契合度与温泉功效/)

	const cover = await renderOgImage({ ...game, iconUrl: undefined })
	const table = await renderOgImage({ ...combos, iconUrl: undefined })
	assert.ok(!cover.equals(table))
	for (const png of [cover, table]) {
		const { format, height, width } = await sharp(png).metadata()
		assert.deepEqual([format, width, height], ['png', 1200, 630])
	}
})
