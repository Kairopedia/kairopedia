import assert from 'node:assert/strict'

import { describe, it } from 'vitest'

import { getExplorerGames } from '@/lib/game-list.ts'
import { matchesPreferences, togglePreference } from '@/lib/play-filters.ts'
import { getEndingNote, reviews } from '@/lib/play-styles.ts'

describe('game recommendations', () => {
	it('accepts any selected mode but requires every other condition', () => {
		assert.equal(matchesPreferences(undefined, []), true)
		assert.equal(matchesPreferences(undefined, ['light']), false)
		assert.equal(matchesPreferences(['shop', 'easy', 'light'], ['battle', 'shop', 'easy', 'light']), true)
		assert.equal(matchesPreferences(['shop', 'easy'], ['battle', 'shop', 'easy', 'light']), false)
		assert.equal(matchesPreferences(['build', 'easy'], ['battle', 'shop', 'easy']), false)
		assert.equal(matchesPreferences(['battle', 'easy', 'free'], ['battle', 'easy', 'paid']), false)
	})

	it('replaces conflicting choices without dropping independent preferences', () => {
		assert.deepEqual(togglePreference(['free', 'light', 'build'], 'plan'), ['free', 'build', 'plan'])
		assert.deepEqual(togglePreference(['easy', 'minimal'], 'hard'), ['minimal', 'hard'])
		assert.deepEqual(togglePreference(['minimal', 'easy'], 'light'), ['easy', 'light'])
		assert.deepEqual(togglePreference(['build', 'paid'], 'free'), ['build', 'free'])
		assert.deepEqual(togglePreference(['build', 'battle'], 'create'), ['build', 'battle', 'create'])
		assert.deepEqual(togglePreference(['cook', 'shop'], 'cook'), ['shop'])
	})

	it('only describes confirmed endings on the profile', () => {
		assert.match(getEndingNote('one-piece-grand-gourmet')!, /原存档/)
		assert.match(getEndingNote('high-sea-saga')!, /没有固定结局/)
		assert.equal(getEndingNote('dream-house-days'), undefined)
		assert.equal(getEndingNote('kochikame-shopping-street'), undefined)
	})

	it('only recommends reviewed games, and uses standard edition prices rather than DX or SP', async () => {
		const games = await getExplorerGames()
		const profiles = new Map(games.map(game => [game.id, game.play]))
		for (const id of Object.keys(reviews)) {
			assert.ok(profiles.get(id)?.reason, id)
		}
		assert.equal(profiles.get('kochikame-shopping-street'), undefined)
		assert.ok(profiles.get('beastie-bay')?.styles.includes('free'))
		assert.ok(!profiles.get('beastie-bay')?.styles.includes('paid'))
		assert.ok(profiles.get('cafeteria-nipponica')?.styles.includes('paid'))
		assert.ok(!profiles.get('cafeteria-nipponica')?.styles.includes('free'))
		assert.ok(!profiles.get('shiny-ski-resort')?.styles.includes('paid'))
		assert.ok(matchesPreferences(profiles.get('pocket-arcade-story')?.styles, ['plan', 'shop']))
	})

	it('distinguishes construction from layout pressure and keeps disputed ratings neutral', async () => {
		const games = await getExplorerGames()
		const styles = (id: string) => games.find(game => game.id === id)?.play?.styles
		assert.ok(matchesPreferences(styles('dungeon-village'), ['build', 'light', 'easy']))
		assert.ok(!matchesPreferences(styles('dungeon-village'), ['minimal']))
		assert.ok(matchesPreferences(styles('game-dev-story'), ['minimal', 'easy']))
		assert.ok(matchesPreferences(styles('game-dev-story'), ['light', 'easy']))
		assert.ok(matchesPreferences(styles('basketball-club-story'), ['train']))
		for (const key of ['minimal', 'light', 'plan', 'easy', 'hard'] as const)
			assert.ok(!matchesPreferences(styles('basketball-club-story'), [key]))
	})
})
