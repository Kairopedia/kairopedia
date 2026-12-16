export interface SearchGroup {
	entries: [id: string, name: string, keywords: string, count: number][]
	game: string
	gameName: string
	type: string
	typeLabel: string
}

export function prepareEntries(groups: SearchGroup[]) {
	return groups.flatMap(({ entries, game, gameName, type, typeLabel }) => {
		const title = gameName.toLowerCase()
		return entries.map(([id, name, keywords, count]) => {
			const key = `${game}:${type}:${id}`
			const text = `${name} ${key} ${typeLabel} ${keywords}`.toLowerCase()
			return { count, game, gameName, key, name, text, title, type, typeLabel }
		})
	})
}

type Entries = ReturnType<typeof prepareEntries>

export function findEntries(entries: Entries, terms: string[]) {
	const exact: Entries = []
	const partial: Entries = []
	for (const entry of entries) {
		// A game title can narrow a search, but shouldn't list its whole catalog.
		if (terms.some(term => entry.text.includes(term)) && terms.every(term => entry.text.includes(term) || entry.title.includes(term))) {
			if (terms.includes(entry.name.toLowerCase())) {
				exact.push(entry)
			}
			else {
				partial.push(entry)
			}
		}
	}
	return exact.concat(partial)
}

export function entryHref({ count, game, name, type }: Entries[number]) {
	return `/games/${game}/catalog?type=${type}&q=${encodeURIComponent(name)}${count > 1 ? '&exact=1' : ''}`
}
