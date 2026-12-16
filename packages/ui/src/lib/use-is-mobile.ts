import { useSyncExternalStore } from 'react'

const MOBILE_MEDIA_QUERY = '(max-width: 639px)'

function subscribeMobile(callback: () => void) {
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
		return () => {}
	}

	const mediaQuery = window.matchMedia(MOBILE_MEDIA_QUERY)
	mediaQuery.addEventListener('change', callback)
	return () => {
		mediaQuery.removeEventListener('change', callback)
	}
}

function getMobileSnapshot() {
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
		return false
	}

	return window.matchMedia(MOBILE_MEDIA_QUERY).matches
}

function getMobileServerSnapshot() {
	return false
}

export function useIsMobile() {
	return useSyncExternalStore(
		subscribeMobile,
		getMobileSnapshot,
		getMobileServerSnapshot,
	)
}
