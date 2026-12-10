export type ThemePreference = 'dark' | 'light' | 'system'
export type ResolvedTheme = 'dark' | 'light'

export const KAIRO_THEME_STORAGE_KEY = 'kairopedia.theme'
export const KAIRO_THEME_CHANGE_EVENT = 'kairo-theme-change'

export const KAIRO_THEME_INIT_SCRIPT = `(function(){try{var k='${KAIRO_THEME_STORAGE_KEY}';var s=localStorage.getItem(k);var p=(s==='light'||s==='dark'||s==='system')?s:'system';var d=p==='dark'||(p==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.dataset.theme=d?'dark':'light';r.dataset.themePreference=p;}catch(e){}})();`

export function isThemePreference(value: unknown): value is ThemePreference {
	return value === 'light' || value === 'dark' || value === 'system'
}

export function getSystemTheme(): ResolvedTheme {
	if (typeof window === 'undefined' || !window.matchMedia) {
		return 'light'
	}
	return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
	if (preference === 'system') {
		return getSystemTheme()
	}
	return preference
}

export function getStoredThemePreference(): ThemePreference {
	if (typeof window === 'undefined') {
		return 'system'
	}
	try {
		const stored = window.localStorage.getItem(KAIRO_THEME_STORAGE_KEY)
		if (isThemePreference(stored)) {
			return stored
		}
	}
	catch {
		// Ignore storage access errors in restricted browsing modes
	}
	const attr = document.documentElement.dataset.themePreference
	if (isThemePreference(attr)) {
		return attr
	}
	return 'system'
}

export function applyThemePreference(preference: ThemePreference): ResolvedTheme {
	const resolved = resolveTheme(preference)
	if (typeof document !== 'undefined') {
		const root = document.documentElement
		root.classList.toggle('dark', resolved === 'dark')
		root.dataset.theme = resolved
		root.dataset.themePreference = preference
	}
	return resolved
}

export function setThemePreference(preference: ThemePreference): ResolvedTheme {
	if (typeof window !== 'undefined') {
		try {
			window.localStorage.setItem(KAIRO_THEME_STORAGE_KEY, preference)
		}
		catch {
			// Ignore storage write errors
		}
	}
	const resolved = applyThemePreference(preference)
	if (typeof window !== 'undefined') {
		window.dispatchEvent(new CustomEvent(KAIRO_THEME_CHANGE_EVENT, {
			detail: { preference, resolved },
		}))
	}
	return resolved
}

export function subscribeThemePreference(
	listener: (preference: ThemePreference, resolved: ResolvedTheme) => void,
): () => void {
	if (typeof window === 'undefined') {
		return () => {}
	}

	const handleThemeChange = () => {
		const preference = getStoredThemePreference()
		const resolved = applyThemePreference(preference)
		listener(preference, resolved)
	}

	const handleStorage = (event: StorageEvent) => {
		if (event.key === null || event.key === KAIRO_THEME_STORAGE_KEY) {
			handleThemeChange()
		}
	}

	const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)')
	const handleMediaChange = () => {
		if (getStoredThemePreference() === 'system') {
			handleThemeChange()
		}
	}

	window.addEventListener(KAIRO_THEME_CHANGE_EVENT, handleThemeChange)
	window.addEventListener('storage', handleStorage)
	mediaQuery?.addEventListener('change', handleMediaChange)

	return () => {
		window.removeEventListener(KAIRO_THEME_CHANGE_EVENT, handleThemeChange)
		window.removeEventListener('storage', handleStorage)
		mediaQuery?.removeEventListener('change', handleMediaChange)
	}
}
