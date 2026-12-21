export const playFilters = {
	battle: '冒险战斗',
	build: '规划建设',
	cook: '料理研发',
	create: '创作发行',
	easy: '容易上手',
	free: 'iOS 免费下载',
	hard: '入门较难',
	light: '布局要求低',
	minimal: '基本无需布局',
	paid: 'iOS 买断无内购',
	plan: '注重规划',
	shop: '店铺经营',
	train: '选手培养',
}

export type Preference = keyof typeof playFilters
const gameplay = ['shop', 'cook', 'build', 'train', 'battle', 'create'] as const
export type Gameplay = typeof gameplay[number]
const layouts = ['minimal', 'light', 'plan'] as const
const difficulties = ['easy', 'hard'] as const
export type Layout = 'mixed' | typeof layouts[number]
export type Difficulty = 'mixed' | typeof difficulties[number]

export const playGroups = [
	{ keys: gameplay, label: '核心玩法', multiple: true },
	{ keys: layouts, label: '布局要求', multiple: false },
	{ keys: difficulties, label: '入门难度', multiple: false },
]

export const preferences: Preference[] = [...gameplay, ...layouts, ...difficulties, 'free', 'paid']
const exclusive: readonly (readonly Preference[])[] = [layouts, difficulties, ['free', 'paid']]
const modes = new Set<Preference>(gameplay)

export function matchesPreferences(styles: Preference[] | undefined, selected: Preference[]) {
	let hasMode = false
	let matchedMode = false
	for (const key of selected) {
		if (modes.has(key)) {
			hasMode = true
			matchedMode ||= !!styles?.includes(key)
		}
		else if (!styles?.includes(key)) {
			return false
		}
	}
	return !hasMode || matchedMode
}

export function togglePreference(selected: Preference[], next: Preference) {
	if (selected.includes(next))
		return selected.filter(value => value !== next)
	const group = exclusive.find(keys => keys.includes(next))
	return [...selected.filter(value => !group?.includes(value)), next]
}
