import { useMemo, useRef, useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
	window.addEventListener('popstate', onChange)
	window.addEventListener('catalogchange', onChange)
	return () => {
		window.removeEventListener('popstate', onChange)
		window.removeEventListener('catalogchange', onChange)
	}
}

export function useCatalogFilters() {
	const search = useSyncExternalStore(subscribe, () => window.location.search, () => '')
	const params = useMemo(() => new URLSearchParams(search), [search])
	const lastEditRef = useRef<string | undefined>(undefined)

	function endEdit() {
		lastEditRef.current = undefined
	}

	function update(changes: Record<string, null | string>, typing = false) {
		const url = new URL(window.location.href)
		// A filter or sort change starts a new result set.
		if (!('page' in changes)) {
			url.searchParams.delete('page')
		}
		for (const [key, value] of Object.entries(changes)) {
			if (value) {
				url.searchParams.set(key, value)
			}
			else {
				url.searchParams.delete(key)
			}
		}
		if (url.search === search)
			return
		// One history entry per edit, not per keystroke.
		if (typing && lastEditRef.current === search) {
			window.history.replaceState(window.history.state, '', url)
		}
		else {
			window.history.pushState(window.history.state, '', url)
		}
		lastEditRef.current = typing && changes.q ? url.search : undefined
		window.dispatchEvent(new Event('catalogchange'))
	}

	return { endEdit, params, update }
}
