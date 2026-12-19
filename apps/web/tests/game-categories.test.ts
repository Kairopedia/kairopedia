import type { ExplorerGameItem } from '@/components/game-explorer'

import assert from 'node:assert/strict'

import { describe, it } from 'vitest'

import { getGameCategories } from '@/lib/game-list.ts'
import { getPrimaryGenre } from '@/lib/i18n.ts'

const game = (id: string, tags: string[]) => ({ id, tags }) as ExplorerGameItem

describe('game categories', () => {
	it('puts classics first, then genres by size, and never makes a page for non-genre tags', () => {
		const games = [
			game('a', ['online', 'rpg']),
			game('b', ['food', 'classic']),
			game('c', ['rpg', 'food', 'f2p']),
			game('d', ['food']),
			game('e', ['collab', 'school', 'classic']),
		]

		const categories = getGameCategories(games)

		assert.deepEqual(categories.map(category => category.tag), ['classic', 'food', 'rpg', 'school'])
		assert.deepEqual(categories.map(category => category.games.map(item => item.id)), [
			['b', 'e'],
			['b', 'c', 'd'],
			['a', 'c'],
			['e'],
		])
	})

	it('takes the first genre tag as the primary genre', () => {
		assert.equal(getPrimaryGenre(['classic', 'online', 'food', 'rpg']), 'food')
		assert.equal(getPrimaryGenre(['classic', 'collab']), undefined)
	})
})
