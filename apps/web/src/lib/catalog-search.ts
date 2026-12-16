export function catalogSearch(query: string) {
	const words = query.toLowerCase().split(/\s+/).filter(Boolean)
	return (fields: (number | string | undefined)[]) => {
		const text = fields.join(' ').toLowerCase()
		return words.every(word => text.includes(word))
	}
}
