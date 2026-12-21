// Switch global-metadata.dat, A/H layers at the string indices in towns.ts.
// Outermost ring is all zero. Next ring: top, left, right, bottom (corners
// included only in horizontal strips). Hex H; w/x are water at H=0/4.
const borders = new Map<string, [string, string, string, string]>([
	['heibon', ['c333333700000ww0000c33370000', '444444480000000000000000', '000000000000000000000000', '0000000000000000000000000000']],
	['yamatani', ['0ww0000000000000000c33370000', 'ww00c4xxx480000000000000', '000000000000000000000000', '000000ww00000000008150000000']],
	['umikawa', ['0000000000000000ww0000000000', '00000c444444448000000000', '0000000000wwwwwwwwwwwwww', '00000000000000wwwwwwwwwwwww0']],
	['sunny-city', ['c33333333333333333370wwwww00', '44444448000wwwwwwwwwww', '0000000000000000000000', '0wwwwwwwwww00000000000000000']],
	['river-city', ['c3333333333333333333370000', '44480000ww00000000c4444800', '000000000www00000000000000', '00000000000000000000000000']],
	['caldera-city', ['c333333333333333333333333337', '44444444444444444444444444', '22222250000072222222222222', '8111111111111111111111111115']],
	['jungle-village', ['c3333333333333333337wwww0000', '44444444480ww0wwwwwwwwww', '00wwww000072250007225000', '0www00000000000000000www0000']],
	['cycle-city', ['000000000000000000000000', '00000c44448000000000000000', '00000000000000000000007250', '000000000000000000000000']],
])

// SimTakasa, shared by both towns. Cells store H + 100 × terrain type.
export function editHeight(cells: number[], w: number, index: number, raise: boolean, occupied: Set<number>, presetId?: string): null | number[] {
	if (!Number.isInteger(w) || w <= 0 || cells.length % w || !Number.isInteger(index) || index < 0 || index >= cells.length)
		return null
	const result = cells.slice()
	if (!raise) {
		const value = cells[index]!
		result[index] = value - Math.min(20, value % 100)
		return result
	}

	const stride = w + 4
	const height = cells.length / w
	const temp = new Uint16Array((height + 4) * stride)
	const border = presetId && borders.get(presetId)
	if (border && border[0].length === w + 2 && border[1].length === height) {
		const [top, left, right, bottom] = border
		const strip = (text: string, start: number, step: number) => {
			for (const [i, code] of [...text].entries())
				temp[start + i * step] = code === 'w' ? 200 : code === 'x' ? 204 : Number.parseInt(code, 16)
		}
		strip(top, stride + 1, 1)
		strip(left, 2 * stride + 1, stride)
		strip(right, 2 * stride + w + 2, stride)
		strip(bottom, (height + 2) * stride + 1, 1)
	}
	const offset = (i: number) => (Math.floor(i / w) + 2) * stride + i % w + 2
	for (const [i, value] of cells.entries())
		temp[offset(i)] = occupied.has(i) ? 300 + value % 100 : value

	const E = 1
	const W = -1
	const S = stride
	const N = -stride
	const SE = S + E
	const SW = S + W
	const NE = N + E
	const NW = N + W
	const around = [0, E, W, S, N, SE, SW, NE, NW]
	const level = (i: number) => Math.floor(temp[i]! % 100 / 20)
	function eligible(i: number) {
		const q = level(i)
		return around.every(d => temp[i + d]! < 100 && level(i + d) >= q)
	}

	// All children share the same trial heights. Once any fails the entire
	// operation is discarded, so no further siblings need to be evaluated.
	function lift(i: number): boolean {
		if (temp[i]! >= 60 || !eligible(i))
			return false
		const h = level(i) + 1
		temp[i] = 20 * h
		const q = (d: number) => level(i + d)
		const low = (d: number) => q(d) < h
		const slope = (d: number, code: number) => {
			temp[i + d] = 20 * q(d) + code
		}
		for (const [r, l, t, base, highT, highL] of [
			[S, SE, SW, 1, 6, 10],
			[E, SE, NE, 2, 6, 9],
			[N, NW, NE, 3, 11, 9],
			[W, NW, SW, 4, 11, 10],
		] as const) {
			if (!low(r))
				continue
			if (r === S || r === E || (low(l) && low(t)))
				slope(r, base)
			if (low(2 * r) && low(l) !== low(t))
				slope(r, low(l) ? highT : highL)
		}
		for (const [t, a, b, code] of [[SE, S, E, 5], [NE, N, E, 7], [SW, S, W, 8], [NW, N, W, 12]] as const) {
			if (low(t) && low(a) && low(b))
				slope(t, code)
		}

		for (const r of [E, W, S, N]) {
			if (!low(2 * r) && low(r) && !lift(i + r))
				return false
		}
		for (const [r, t] of [[W, NW], [N, NW], [S, SW], [S, SE], [E, SE], [E, NE], [N, NE], [W, SW]] as const) {
			if (low(r + t) || q(r) === h || q(t) === h)
				continue
			const next = low(r) && eligible(i + r) ? r : t
			if (!low(next) || !lift(i + next))
				return false
		}
		for (const [t, a, b] of [[NE, N, E], [SW, S, W], [SE, S, E], [NW, N, W]] as const) {
			if (low(2 * t) || !low(t) || [a, b].some(r => q(r) === h && q(r + t) === h))
				continue
			if (!lift(i + t))
				return false
		}
		return true
	}

	if (!lift(offset(index)))
		return null
	for (let i = 0; i < result.length; i++) {
		if (cells[i]! < 100 && !occupied.has(i))
			result[i] = temp[offset(i)]!
	}
	return result
}
