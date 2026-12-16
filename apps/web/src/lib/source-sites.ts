export interface SourceSite {
	host: string
	pages: { href: string, label: string }[]
}

export function entrySourceSites(entries: { source?: string }[]) {
	return sourceSites(entries.flatMap(({ source }) => source?.match(/https?:\/\/wikiwiki\.jp\/[^\s；，。]+/g) ?? []))
}

/** Lists each cited page once, grouped by site and labeled by the path segments that tell that site's pages apart. */
export function sourceSites(urls: string[]): SourceSite[] {
	const gamePage = urls.map(url => new URL(url))
		.filter(url => url.hostname === 'wikiwiki.jp')
		.map(url => url.pathname.match(/^\/kairoparknew\/(?!others\/)[^/]+/)?.[0])
		.find(Boolean)
	const pages = [...new Set(urls.map((url) => {
		const page = new URL(url)
		page.hash = ''
		if (gamePage && page.hostname === 'wikiwiki.jp') {
			page.pathname = gamePage
		}
		return page.href
	}))].map(href => new URL(href))
	return [...Map.groupBy(pages, url => url.hostname.replace(/^www\./, ''))].map(([host, urls]) => {
		const paths = urls.map((url) => {
			try {
				return decodeURI(url.pathname).split('/').filter(Boolean)
			}
			catch {
				// Some Japanese wikis percent-encode EUC-JP paths, which decodeURI rejects.
				return []
			}
		})
		let shared = 0
		while (urls.length > 1 && paths.every(path => path.length > shared + 1 && path[shared] === paths[0]![shared])) {
			shared++
		}
		return {
			host,
			pages: urls.map((url, index) => ({
				href: url.href,
				label: url.pathname === gamePage ? '本作首页' : paths[index]!.slice(shared).join('/') || `${index + 1}`,
			})),
		}
	})
}
