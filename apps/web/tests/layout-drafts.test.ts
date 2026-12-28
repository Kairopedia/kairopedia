import { beforeEach, expect, it, vi } from 'vitest'

import { readBuilt, readDrafts, saveBuilt, saveDraft } from '@/lib/layout-drafts'

const stored = new Map<string, string>()
const plans = () => readDrafts('town').map(({ plan }) => plan)

beforeEach(() => {
	stored.clear()
	vi.stubGlobal('localStorage', {
		getItem: (key: string) => stored.get(key) ?? null,
		setItem: (key: string, value: string) => stored.set(key, value),
	})
})

it('merges legacy Baratie ticks without merging custom grid positions', () => {
	const id = 'one-piece-grand-gourmet'
	saveBuilt(id, new Set(['baratie-0 table 21 20', 'baratie-10 table 21 20', ' table 21 20']))
	expect(readBuilt(id)).toEqual(new Set(['baratie table 21 20', ' table 21 20']))
})

it('keeps both versions when two tabs change the same draft', () => {
	expect(saveDraft('town', 1, 'first')).toBe(1)
	expect(saveDraft('town', 1, 'theirs', 'first')).toBe(1)
	const mine = saveDraft('town', 1, 'mine', 'first')!
	expect(plans()).toEqual(['mine', 'theirs'])
	// This tab goes on with its own copy.
	expect(saveDraft('town', mine, 'mine again', 'mine')).toBe(mine)
	expect(plans()).toEqual(['mine again', 'theirs'])
})

it('lets go of the draft left alone the longest', () => {
	for (let id = 1; id <= 12; id++) {
		saveDraft('town', id, `plan ${id}`)
	}
	saveDraft('town', 1, 'plan 1 again', 'plan 1')
	saveDraft('town', 13, 'plan 13')
	expect(plans()).toHaveLength(12)
	expect(plans().slice(0, 2)).toEqual(['plan 13', 'plan 1 again'])
	expect(plans()).not.toContain('plan 2')
})

it('says when the browser would not save', () => {
	vi.stubGlobal('localStorage', {
		getItem: () => 'not JSON',
		setItem: () => {
			throw new DOMException('Full', 'QuotaExceededError')
		},
	})
	expect(plans()).toEqual([])
	expect(saveDraft('town', 1, 'plan')).toBeUndefined()
})
