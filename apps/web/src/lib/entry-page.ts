// Entries that answer a player's question get a page of their own at their group's `pagePath` plus their id,
// which the edge Worker in worker/index.ts renders on demand.
// Static pages for all of them would pass the Workers Free plan's 20,000 asset files.
export function hasEntryPage(row: { description?: string, unlock?: string }) {
	return Boolean(row.unlock || row.description)
}
