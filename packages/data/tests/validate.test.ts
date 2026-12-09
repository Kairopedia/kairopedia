import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { GAMES_DIR, validateGamesDir } from '../src/validate.ts'

describe('validateGamesDir', () => {
	it('validates the repository dataset with zero issues', async () => {
		const result = await validateGamesDir(GAMES_DIR)
		expect(result.issues).toEqual([])
		expect(result.bundles.length).toBeGreaterThan(0)
	})

	it('catches broken cross-file combo references', async () => {
		const tmpRoot = await mkdtemp(path.join(os.tmpdir(), 'kairopedia-data-test-'))
		try {
			const gameDir = path.join(tmpRoot, 'demo-game')
			await mkdir(gameDir, { recursive: true })
			await writeFile(
				path.join(gameDir, 'game.json'),
				JSON.stringify({
					catalogTypes: ['genre'],
					hasCombos: true,
					id: 'demo-game',
					names: { 'zh-Hans': '测试游戏' },
					releases: [],
					tags: [],
					verified: false,
				}),
			)
			await writeFile(
				path.join(gameDir, 'genres.json'),
				JSON.stringify({
					game: 'demo-game',
					items: [{ id: 'rpg', names: { 'zh-Hans': 'RPG' }, tags: [], verified: false }],
					type: 'genre',
				}),
			)
			await writeFile(
				path.join(gameDir, 'combos.json'),
				JSON.stringify({
					combos: [
						{
							id: 'broken-combo',
							items: [
								{ id: 'rpg', type: 'genre' },
								{ id: 'does-not-exist', type: 'genre' },
							],
							rating: 'great',
							verified: false,
						},
					],
					game: 'demo-game',
				}),
			)

			const result = await validateGamesDir(tmpRoot)
			expect(result.issues.some(issue => issue.message.includes('does-not-exist'))).toBe(true)
		}
		finally {
			await rm(tmpRoot, { force: true, recursive: true })
		}
	})
})
