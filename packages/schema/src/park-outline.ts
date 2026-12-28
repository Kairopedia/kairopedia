// Layout axes are transposed. Pad for the exterior walk and its diagonal probes.
export function parkOutline(old: number[], start: number, end: number, w: number, h: number, parade: boolean, forbidden: number[], direction = 2): number[] | string {
	const valid = (i: number) => Number.isInteger(i) && i >= 0 && i < w * h
	if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0 || !valid(start) || !valid(end) || !old.every(valid))
		return '轨道超出地图范围'
	const x = Math.min(start % w, end % w)
	const right = Math.max(start % w, end % w)
	const y = Math.floor(Math.min(start, end) / w)
	const bottom = Math.floor(Math.max(start, end) / w)
	if (x === right || y === bottom)
		return '轨道选区的宽高都至少为 2 格'

	const stride = w + 4
	const pad = (i: number) => (Math.floor(i / w) + 2) * stride + i % w + 2
	const index = (i: number) => (Math.floor(i / stride) - 2) * w + i % stride - 2
	// Original up, right, down, left.
	const directions = [-1, stride, 1, -stride]
	const course = new Set(old.map(pad))
	if (old.length && !course.has(pad(start)))
		return '请从原轨道上开始拖选'

	const ring: number[] = []
	for (let row = y; row <= bottom; row++) {
		for (let col = x; col <= right; col++) {
			if (row === y || row === bottom || col === x || col === right)
				ring.push(pad(row * w + col))
		}
	}
	if (old.length) {
		let hits = 0
		for (const cell of ring) {
			if (cell === pad(start))
				continue
			for (const delta of [0, ...directions]) {
				if (course.has(cell + delta))
					hits++
			}
		}
		if (hits < 3)
			return '选区与原轨道接触不足 3 次'
	}

	function walk(nodes: Set<number>, seed: number, facing: number) {
		const outline: number[] = []
		const trace = new Set<number>()
		const add = (cell: number) => {
			if (outline.at(-1) !== cell)
				outline.push(cell)
		}
		const origin = seed + directions[(facing + 1) % 4]!
		let cell = origin
		// A first rectangle has exactly eight extra exterior steps, even on a tiny canvas.
		const limit = old.length ? w * h : ring.length + 8
		for (let step = 0; step <= limit; step++) {
			trace.add(cell)
			const front = cell + directions[facing]!
			const side = directions[(facing + 1) % 4]!
			if (!nodes.has(cell - side)) {
				facing = (facing + 3) % 4
			}
			else {
				add(cell - side)
				if (nodes.has(front)) {
					add(front - side)
					add(front)
					if (nodes.has(cell + side)) {
						add(front + side)
						add(cell + side)
						facing = (facing + 2) % 4
					}
					else {
						facing = (facing + 1) % 4
					}
				}
			}
			cell += directions[facing]!
			if (cell === origin) {
				// A corner can be visited from both sides of the seam in a cyclic list.
				if (outline.length > 1 && outline.at(-1) === outline[0])
					outline.pop()
				return { outline, trace }
			}
		}
		return null
	}

	// Preview uses R before G, keeping the first node on ties.
	const nodes = new Set([...ring, ...course])
	let seed = ring[0]!
	for (const cell of nodes) {
		const diff = Math.floor(cell / stride) - Math.floor(seed / stride)
		if (parade ? diff < 0 : diff > 0)
			seed = cell
	}
	const preview = walk(nodes, seed, parade ? 2 : 0)
	if (!preview)
		return '轨道轮廓无法闭合'
	const first = old.length ? pad(old[0]!) : seed
	if (forbidden.length && !preview.trace.has(first)) {
		const blocked = new Set(forbidden.filter(valid).map(pad))
		const seen = preview.trace
		const queue = [first]
		seen.add(first)
		for (const cell of queue) {
			if (blocked.has(cell))
				return '轨道不能围住禁入通路'
			for (const delta of directions) {
				const next = cell + delta
				if (next % stride < 2 || next % stride >= w + 2 || next < 2 * stride || next >= (h + 2) * stride || seen.has(next))
					continue
				seen.add(next)
				queue.push(next)
			}
		}
	}
	// Commit only the previewed additions, then retrace from the original head.
	if (!old.length)
		return preview.outline.map(index)
	for (const cell of preview.outline)
		course.add(cell)
	// The old head rotates with the ride. Start outside it on the gate side, not always below.
	const result = walk(course, first, parade ? 2 : (6 - direction) % 4)
	return result ? result.outline.map(index) : '从原轨道起点重算时无法闭合'
}
