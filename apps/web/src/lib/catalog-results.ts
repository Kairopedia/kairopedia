import type { ComboEntryView, ElementGroupView } from '@/components/combo-finder'

export const PAGE_SIZE = 50

/** Group simple pairs by element; names, effects and recipes need a row each. */
export function isPairTable(combos: ComboEntryView[], elementGroups: ElementGroupView[]): boolean {
	return elementGroups.length === 2 && combos.every(combo =>
		combo.items.length === 2
		&& !combo.firstConnector
		&& combo.items[0].type !== combo.items[1].type
		&& !combo.name
		&& !combo.bonus,
	)
}
