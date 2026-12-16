// Astro wraps every nested prop in a type tag and HTML-escapes every field name.
// Send each column name once. These view models contain JSON values, never null.
export interface PageRows<T> {
	columns: (keyof T)[]
	data: string
	sources: string[]
}

export function packRows<T extends { source?: string }>(rows: T[]): PageRows<T> {
	const columns = [...new Set(rows.flatMap(row => Object.keys(row)))] as (keyof T)[]
	const sources = new Map<string, number>()
	const data = rows.map(row => columns.map((key) => {
		if (key !== 'source' || !row.source) {
			return row[key]
		}
		// Thousands of citations can differ only by their fragment.
		const base = row.source.split('#', 1)[0]!
		if (!sources.has(base)) {
			sources.set(base, sources.size)
		}
		return [sources.get(base), row.source.slice(base.length)]
	}))
	return { columns, data: JSON.stringify(data), sources: [...sources.keys()] }
}

export function unpackRows<T>({ columns, data, sources }: PageRows<T>): T[] {
	const rows: unknown[][] = JSON.parse(data)
	return rows.map((values) => {
		const row: Partial<T> = {}
		columns.forEach((key, index) => {
			let value = values[index]
			if (value === null) {
				return
			}
			if (key === 'source' && Array.isArray(value)) {
				value = sources[value[0]] + value[1]
			}
			row[key] = value as T[typeof key]
		})
		return row as T
	})
}
