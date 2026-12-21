import { parkOutline } from '@kairopedia/schema/grid'
import { describe, expect, it } from 'vitest'

// Coordinates in layout-placement.md are in original map order.
const at = (x: number, y: number) => x * 14 + y
const old = [131, 117, 103, 89, 75, 76, 77, 78, 79, 93, 107, 121, 135, 134, 133, 132]
const drag = (start: number, end: number, forbidden: number[] = []) => parkOutline(old, start, end, 14, 13, false, forbidden)

describe('switch park outlines', () => {
	it('starts at the transposed extreme and walks in order even on the canvas edge', () => {
		expect(parkOutline([], 0, 3, 2, 2, false, [])).toEqual([2, 0, 1, 3])
		expect(parkOutline([], 0, 12, 5, 6, false, [])).toEqual([10, 5, 0, 1, 2, 7, 12, 11])
		expect(parkOutline([], 12, 0, 5, 6, true, [])).toEqual([0, 1, 2, 7, 12, 11, 10, 5])
		expect(parkOutline([], at(5, 5), at(9, 9), 14, 13, false, [])).toEqual(old)
	})

	it('requires a valid rectangle, an existing start and three hits beyond the start', () => {
		expect(drag(at(5, 5), -1)).toMatch(/范围/)
		expect(drag(at(5, 5), at(5, 9))).toMatch(/宽高/)
		expect(drag(at(6, 6), at(9, 9))).toMatch(/开始/)
		expect(drag(at(5, 5), at(3, 3))).toMatch(/接触/)
		expect(drag(at(5, 5), at(7, 7))).toEqual(old)
	})

	it('removes the shared edge and retraces from the old head', () => {
		const full = drag(at(5, 9), at(1, 5))
		const partial = drag(at(7, 5), at(3, 3))
		if (typeof full === 'string' || typeof partial === 'string')
			throw new TypeError('Expected two valid outlines')
		expect(full).toHaveLength(24)
		expect(full[0]).toBe(old[0])
		expect(full.filter(i => !old.includes(i))).toHaveLength(11)
		expect(old.filter(i => !full.includes(i))).toEqual([76, 77, 78])
		expect(partial).toHaveLength(24)
		expect(partial.filter(i => !old.includes(i))).toHaveLength(9)
		expect(old.filter(i => !partial.includes(i))).toEqual([at(6, 5)])
	})

	it('floods both sides of the shared edge but not the exterior trace or a concave notch', () => {
		for (const cell of [at(7, 7), at(4, 4), old[0]!])
			expect(drag(at(7, 5), at(3, 3), [cell])).toMatch(/通路/)
		expect(drag(at(7, 5), at(3, 3), [at(4, 6), at(3, 8)])).toHaveLength(24)
	})

	it('checks parade passages and preserves the parade head after extension', () => {
		const parade = [...old.slice(4), ...old.slice(0, 4)]
		const extend = (forbidden: number[]) => parkOutline(parade, at(9, 5), at(11, 9), 14, 13, true, forbidden)
		expect(extend([at(10, 7)])).toMatch(/通路/)
		expect(extend([at(12, 7)])).toEqual(parkOutline([], at(5, 5), at(11, 9), 14, 13, true, []))
	})

	it('rejects a preview that swallows the original walk origin and prevents closure', () => {
		expect(drag(at(9, 5), at(11, 9))).toMatch(/重算/)
	})
})
