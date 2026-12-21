import type { Preset } from './grid.ts'

// map00.map: 4×4 plots from (14,16), in regions.ts ID order. Dots are initial floor.
const plots = [
	['0', '1', '2', '3', '4'],
	['5', '6', '7', '8', '9'],
	['10', '11', '.', '.', '.'],
	['12', '13', '.', '.', '.'],
	['14', '15', '16', '.', '.'],
]

// ExpandLot traces the perimeter including the diagonal at a concave corner.
// The 18×18 crop starts at (15,17); entrance 18 at (33,26..27) is outside it.
export function sushiWalls(open: string[]): Preset['blocked'] {
	const walls: Preset['blocked'] = []
	const closed = plots.map(row => row.map(id => id !== '.' && !open.includes(id)))
	for (let y = 0; y < 18; y++) {
		for (let x = 0; x < 18; x++) {
			const left = Math.floor(x / 4)
			const top = Math.floor(y / 4)
			// Locked preset rectangles already cover these cells. Plot 16 extends up, not down.
			if (closed[top]![left] || (left === 2 && y >= 14 && closed[4]![2]))
				continue
			// The raw 3×3 neighborhood spans (x,y)..(x+2,y+2) relative to the plot grid.
			const right = Math.floor((x + 2) / 4)
			const bottom = Math.floor((y + 2) / 4)
			if (closed[top]![right] || closed[bottom]![left] || closed[bottom]![right])
				walls.push({ label: '外墙', x, y })
		}
	}
	return walls
}
