import type { CollectionEntry } from 'astro:content'

import { getCollection } from 'astro:content'

let published: Promise<CollectionEntry<'news'>[]> | undefined

export function getNews() {
	published ??= getCollection('news', entry => !entry.data.draft)
		.then(entries => entries.toSorted((a, b) => b.data.date.getTime() - a.data.date.getTime()))
	return published
}
