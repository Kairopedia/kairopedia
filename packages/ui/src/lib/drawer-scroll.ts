/**
 * Popup ref for rounded-drawer. Under Safari's toolbar, the library lays the drawer out from the top of the
 * document, so theme.css offsets it by the scroll position it opens at. While it is mounted, any scroll, such as
 * cmdk scrolling its selected item into view, is undone so the page stays where the drawer was placed.
 */
export function pinPageUnderDrawer(popup: HTMLElement | null) {
	const root = document.documentElement
	if (!popup || !root.classList.contains('drawer-under-toolbar'))
		return

	const scrollY = window.scrollY
	const hold = () => {
		if (window.scrollY !== scrollY)
			window.scrollTo({ behavior: 'instant', top: scrollY })
	}
	root.style.setProperty('--kairo-drawer-scroll-top', `${scrollY}px`)
	window.addEventListener('scroll', hold)

	return () => {
		window.removeEventListener('scroll', hold)
		root.style.removeProperty('--kairo-drawer-scroll-top')
	}
}
