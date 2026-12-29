import { beforeEach, expect, it, vi } from 'vitest'

import { readBuilt, readDraft, readDrafts, removeDraft, saveBuilt, saveDraft } from '@/lib/layout-drafts'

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
	expect(saveBuilt(id, new Set(['baratie-0 table 21 20', 'baratie-10 table 21 20', ' table 21 20']))).toBe(true)
	expect(readBuilt(id)).toEqual(new Set(['baratie table 21 20', ' table 21 20']))
})

it('isolates malformed entries and falls back to the creation time for broken dates', () => {
	stored.set('kairopedia:layouts:town', JSON.stringify([
		null,
		'bad',
		{},
		{ id: '1', plan: 'bad' },
		{ id: 2, plan: {} },
		{ id: 3, plan: '' },
		{ id: 4, plan: 'missing date' },
		{ id: 5, plan: 'invalid date', savedAt: 1e20 },
		{ id: 6, plan: 'ok', savedAt: 7 },
	]))
	expect(readDrafts('town')).toEqual([
		{ id: 4, plan: 'missing date', savedAt: 4 },
		{ id: 5, plan: 'invalid date', savedAt: 5 },
		{ id: 6, plan: 'ok', savedAt: 7 },
	])
	expect(saveDraft('town', 6, 'changed', 'ok')).toBe(6)
	removeDraft('town', 5)
	expect(plans()).toEqual(['changed', 'missing date'])
})

it('edits the selected draft even when a newer one has identical contents', () => {
	saveDraft('town', 1, 'same')
	saveDraft('town', 2, 'same')
	expect(readDraft('town', 'same')?.id).toBe(2)
	const selected = readDraft('town', 'same', { id: 1 })!
	saveDraft('town', selected.id, 'changed', selected.plan)
	expect(readDrafts('town').map(({ id, plan }) => [id, plan])).toEqual([[1, 'changed'], [2, 'same']])
})

it('resumes a shelf view or normalized link against the original stored version only', () => {
	saveDraft('town', 1, 'original')
	saveDraft('town', 2, 'view')
	const ref = { id: 1, seen: 'original' }
	const opened = readDraft('town', 'view', ref)!
	expect(opened).toMatchObject({ id: 1, plan: 'original' })
	saveDraft('town', 1, 'theirs', 'original')
	// Reloading our old address must not claim the other tab's version or the matching second draft.
	expect(readDraft('town', 'view', ref)).toBeUndefined()
	expect(readDraft('town', 'original', { id: 1 })).toBeUndefined()
	saveDraft('town', opened.id, 'mine', opened.plan)
	expect(plans()).toEqual(['mine', 'theirs', 'view'])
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

it('never reuses an occupied id when two saves share a timestamp', () => {
	const clock = vi.spyOn(Date, 'now').mockReturnValue(10)
	try {
		saveDraft('town', 10, 'theirs')
		expect(saveDraft('town', 10, 'mine', 'first')).not.toBe(10)
		expect(plans()).toEqual(['mine', 'theirs'])
	}
	finally {
		clock.mockRestore()
	}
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
	expect(saveBuilt('town', new Set(['shop']))).toBe(false)
})
