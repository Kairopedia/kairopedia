// Astro wraps every nested prop in a type tag and HTML-escapes every field name.
// Send each column name once. These view models contain JSON values, never null.
export interface PageRows<T> {
	columns: (keyof T)[]
	data: string
}

export function packRows<T extends object>(rows: T[]): PageRows<T> {
	const columns = [...new Set(rows.flatMap(row => Object.keys(row)))] as (keyof T)[]
	const data = rows.map(row => columns.map(key => row[key]))
	return { columns, data: JSON.stringify(data) }
}

export function unpackRows<T>({ columns, data }: PageRows<T>): T[] {
	const rows: unknown[][] = JSON.parse(data)
	return rows.map((values) => {
		const row: Partial<T> = {}
		columns.forEach((key, index) => {
			const value = values[index]
			if (value === null) {
				return
			}
			row[key] = value as T[typeof key]
		})
		return row as T
	})
}
