/** A layout kept on this device. `plan` is the text a share link carries. */
export interface Draft {
	id: number
	plan: string
	savedAt: number
}

/** Kept in the tab's history, never in the share link. `seen` is needed only when the address differs from storage. */
export interface DraftRef {
	id: number
	seen?: string | undefined
}

const KEPT = 12

const draftsKey = (game: string) => `kairopedia:layouts:${game}`
const builtKey = (game: string) => `kairopedia:layout-built:${game}`
const lookKey = 'kairopedia:layout-look'

function read(key: string): unknown {
	try {
		return JSON.parse(localStorage.getItem(key) ?? 'null')
	}
	catch {
		return null
	}
}

function write(key: string, value: unknown) {
	try {
		localStorage.setItem(key, JSON.stringify(value))
		return true
	}
	catch {
		return false
	}
}

function timestamp(value: unknown): value is number {
	return typeof value === 'number' && Number.isInteger(value) && value >= 0 && Number.isFinite(new Date(value).getTime())
}

/** Newest first. */
export function readDrafts(game: string): Draft[] {
	const drafts = read(draftsKey(game))
	if (!Array.isArray(drafts))
		return []
	return drafts.flatMap((item: unknown) => {
		if (!item || typeof item !== 'object' || !('id' in item) || !timestamp(item.id)
			|| !('plan' in item) || typeof item.plan !== 'string' || !item.plan) {
			return []
		}
		// The id is the creation time, so a missing or damaged save time needn't cost a layout.
		const savedAt = 'savedAt' in item && timestamp(item.savedAt) ? item.savedAt : item.id
		return [{ id: item.id, plan: item.plan, savedAt }]
	})
}

/** A stale local visit must not claim another tab's newer version or a different draft with identical text. */
export function readDraft(game: string, text: string, ref?: DraftRef) {
	const seen = ref?.seen ?? text
	return readDrafts(game).find(draft => (!ref || draft.id === ref.id) && draft.plan === seen)
}

/**
 * Saves over the text this tab last read or wrote. When another tab has changed the draft since, the plan is kept
 * under a new id, so neither version is lost. Returns the id it was saved under, or nothing when storage is unavailable.
 */
export function saveDraft(game: string, id: number, plan: string, seen?: string): number | undefined {
	const drafts = readDrafts(game)
	const current = drafts.find(draft => draft.id === id)
	let target = id
	if (current && current.plan !== seen && current.plan !== plan) {
		target = Date.now()
		while (drafts.some(draft => draft.id === target))
			target++
	}
	const next = [{ id: target, plan, savedAt: Date.now() }, ...drafts.filter(draft => draft.id !== target)]
	return write(draftsKey(game), next.slice(0, KEPT)) ? target : undefined
}

export function removeDraft(game: string, id: number) {
	write(draftsKey(game), readDrafts(game).filter(draft => draft.id !== id))
}

/** Pieces the player has ticked off, kept per game because they stand in the game whatever the plan says. */
export function readBuilt(game: string): Set<string> {
	const built = read(builtKey(game))
	if (!Array.isArray(built))
		return new Set()
	return new Set(built.filter((spot): spot is string => typeof spot === 'string')
		.map(spot => game === 'one-piece-grand-gourmet' ? spot.replace(/^baratie-\d+ /, 'baratie ') : spot))
}

export function saveBuilt(game: string, built: Set<string>) {
	return write(builtKey(game), [...built])
}

export type Look = 'image' | 'text'

export function readLook(): Look {
	return read(lookKey) === 'text' ? 'text' : 'image'
}

export function saveLook(look: Look) {
	write(lookKey, look)
}
