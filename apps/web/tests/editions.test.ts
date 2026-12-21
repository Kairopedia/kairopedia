import type { Edition } from '@kairopedia/schema'

import assert from 'node:assert/strict'

import { it } from 'vitest'

import { getEditionAliases, getEditionNote } from '@/lib/data.ts'

const editions: Edition[] = [
	{ id: 'standard', label: '原版', platforms: [] },
	{ id: 'dx', label: 'DX 版', platforms: [] },
	{ id: 'plus', label: 'Apple Arcade +', platforms: [] },
]

it('names editions the way stores do', () => {
	const names = { 'en': 'Dream House Days', 'ja': 'お住まい夢物語', 'zh-Hans': '幸福公寓物语' }
	assert.deepEqual(getEditionAliases({ editions, names }), [
		'幸福公寓物语DX',
		'お住まい夢物語DX',
		'Dream House Days DX',
		'幸福公寓物语+',
		'お住まい夢物語+',
		'Dream House Days+',
	])
})

it('marks only entries limited to some editions', () => {
	assert.equal(getEditionNote({ editions }, undefined), undefined)
	assert.equal(getEditionNote({ editions }, ['dx']), '仅 DX 版')
	assert.equal(getEditionNote({ editions }, ['standard', 'dx']), '仅原版、DX 版')
})
