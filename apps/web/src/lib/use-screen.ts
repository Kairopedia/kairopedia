import { useCallback, useSyncExternalStore } from 'react'

/** Whether the window matches a media query. For parts of a page that are drawn in the browser only. */
export function useMedia(query: string) {
	const subscribe = useCallback((update: () => void) => {
		const media = matchMedia(query)
		media.addEventListener('change', update)
		return () => media.removeEventListener('change', update)
	}, [query])
	return useSyncExternalStore(subscribe, () => matchMedia(query).matches)
}

/** Whether lists fit beside the board: in a desktop window, and on a phone held sideways. */
export function useBeside() {
	return useMedia('(width >= 64rem), ((width >= 36rem) and (height < 30rem))')
}

function onFullScreen(update: () => void) {
	document.addEventListener('fullscreenchange', update)
	return () => document.removeEventListener('fullscreenchange', update)
}

export function useFullScreen() {
	return useSyncExternalStore(onFullScreen, () => !!document.fullscreenElement)
}

/** Takes the whole screen or gives it back. It is the page that goes full, because menus and dialogs hang on its body. */
export function toggleFullScreen() {
	const done = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
	// The browser may refuse, and then nothing changes.
	done.catch(() => {})
}
