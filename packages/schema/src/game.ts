import { z } from 'zod'

import {
	accentColorSchema,
	catalogTypeSchema,
	localizedTextSchema,
	otherNameSchema,
	partialDateSchema,
	platformSchema,
	slugSchema,
	verificationMetaSchema,
} from './common.ts'
import { MAX_SIDE } from './grid.ts'

export const releaseSchema = z.object({
	date: partialDateSchema.optional(),
	platform: platformSchema,
	region: z.string().min(1).optional(),
	url: z.url().optional(),
})

export const appStoreListingSchema = z.object({
	edition: z.enum(['dx', 'plus', 'sp', 'standard']),
	id: z.string().regex(/^\d+$/, 'App Store id must be numeric'),
	inAppPurchases: z.boolean(),
	languages: z.array(z.string().regex(/^[a-z]{2}(?:-[A-Z][a-z]{3})?$/, 'Must be a language tag such as ja or zh-Hant')).min(1),
	name: z.string().min(1).optional(),
	pricing: z.enum(['apple-arcade', 'free', 'paid']),
	releaseDate: partialDateSchema,
	storefronts: z.array(z.string().regex(/^[a-z]{2}$/, 'Must be a lowercase storefront code such as jp')).min(1),
})

/**
 * A version of the same game that shares this page, such as a DX, SP or Apple Arcade release.
 * Remakes and new games with their own data get their own game folder instead.
 * Catalog entries and combos that exist in only some editions list those edition ids.
 */
export const editionSchema = verificationMetaSchema.extend({
	/** Matches `appStore[].edition` where the edition has App Store listings, such as `dx`. */
	id: slugSchema,
	/** Short label shown on badges, such as "DX 版". */
	label: z.string().trim().min(1),
	platforms: z.array(platformSchema).default([]),
	releaseDate: partialDateSchema.optional(),
	/** What sets this edition apart from the others, in the editors' own words. */
	summary: localizedTextSchema.optional(),
})

const gridSide = z.number().int().min(1).max(MAX_SIDE)
const point = z.object({ x: z.int().nonnegative(), y: z.int().nonnegative() })
const cell = point.extend({ label: z.string().min(1) })
const gridPreset = z.object({
	areas: z.array(z.object({
		id: z.string().min(1),
		label: z.string().min(1),
		rects: z.array(point.extend({ h: gridSide, w: gridSide })).min(1),
		requires: z.array(z.string()).optional(),
	})).optional(),
	blocked: z.array(cell).default([]),
	h: gridSide,
	heights: z.array(z.int()).optional(),
	id: slugSchema,
	insert: z.object({ at: z.int().nonnegative(), count: z.int().nonnegative() }).optional(),
	label: z.string().min(1),
	layer: slugSchema.optional(),
	marks: z.array(cell).optional(),
	note: z.string().optional(),
	obstacle: z.object({ label: z.string().min(1), locked: z.boolean().optional() }).optional(),
	origin: z.object({ x: z.int(), y: z.int() }).optional(),
	source: z.string().min(1),
	terrainOnly: z.record(z.string(), z.array(z.string()).min(1)).optional(),
	w: gridSide,
	water: z.array(point).optional(),
}).refine(({ areas = [], blocked, h, heights, insert, marks = [], w, water = [] }) => {
	const ids = new Set(areas.map(area => area.id))
	return [...blocked, ...marks, ...water].every(cell => cell.x < w && cell.y < h)
		&& new Set(blocked.map(cell => cell.y * w + cell.x)).size === blocked.length
		&& (!heights || heights.length === w * h) && (!insert || insert.at + insert.count <= h)
		&& ids.size === areas.length && areas.every(area => area.rects.every(box => box.x + box.w <= w && box.y + box.h <= h)
			&& area.requires?.every(id => ids.has(id) && id !== area.id) !== false)
}, 'Invalid layout geometry or area reference')

const comboRangeText = {
	/** Ids in combos.json that follow another rule, such as unlock conditions. */
	skip: z.array(slugSchema).min(1).optional(),
	source: z.string().trim().min(1),
	/** The rule as the layout planner states it. */
	text: z.string().trim().min(1),
}

/** How close a combo's members must be placed. Touching part of a large piece counts. */
export const comboRangeSchema = z.discriminatedUnion('kind', [
	/**
	 * Some square of `side` cells reaches every member. "Within 2 cells of each other" is the same as side 3.
	 * With `hub`, one member must reach all the others. `'first'` fixes that role to the first slot.
	 * With `stretch`, a building larger than one cell may stand in for the middle cell, member or not, and the square grows around it.
	 */
	z.object({ hub: z.union([z.boolean(), z.literal('first')]).optional(), kind: z.literal('square'), pairs: z.boolean().optional(), side: z.int().min(2), stretch: z.boolean().optional(), ...comboRangeText }),
	/** Members stand in one row, in any order. They must touch side by side unless `gaps` is true. */
	z.object({ align: z.literal('top').optional(), gaps: z.boolean().optional(), kind: z.literal('row'), ...comboRangeText }),
	/** Members connect through shared edges. */
	z.object({ kind: z.literal('touch'), ...comboRangeText }),
	/** Members lie in the same zone, on the combo's floor if it names one. */
	z.object({ kind: z.literal('zone'), ...comboRangeText }),
])

export const gameSchema = verificationMetaSchema.extend({
	$schema: z.string().optional(),
	accent: accentColorSchema.default('amber'),
	appStore: z.array(appStoreListingSchema).default([]),
	catalogTypes: z.array(catalogTypeSchema).default([]),
	comboRange: comboRangeSchema.optional(),
	editions: z.array(editionSchema).default([]),
	hasCombos: z.boolean().default(false),
	icon: z.string().regex(/^[\w.-]+\.(?:gif|jpe?g|png|webp)$/, 'icon must be a local image filename').optional(),
	id: slugSchema,
	layoutAnchor: z.enum(['top-left', 'bottom-right']).optional(),
	layoutLinks: z.array(z.object({
		author: z.string().trim().min(1),
		title: z.string().trim().min(1),
		url: z.url({ protocol: /^https$/ }),
	})).min(1).optional(),
	layoutMarkerType: catalogTypeSchema.optional(),
	layoutNote: z.string().trim().min(1).optional(),
	layoutPresets: z.array(gridPreset).min(1).refine(list => new Set(list.map(p => p.id)).size === list.length, 'Duplicate layout preset').optional(),
	layoutRules: z.object({
		floorChange: z.record(z.string(), z.object({ deckOnly: z.boolean(), id: z.int(), locked: z.boolean() })).optional(),
		keepLast: z.array(z.string()).optional(),
		rotate: z.array(z.string()).optional(),
	}).optional(),
	/** Entries, as `type:id`, that the game's files list but no player can build. The layout planner leaves them out. */
	layoutSkip: z.array(z.string()).min(1).optional(),
	names: localizedTextSchema,
	otherNames: z.array(otherNameSchema).default([]),
	publisher: z.string().trim().min(1).optional(),
	releases: z.array(releaseSchema).default([]),
	series: slugSchema.optional(),
	summary: localizedTextSchema.optional(),
	tags: z.array(slugSchema).default([]),
})

export type ComboRange = z.infer<typeof comboRangeSchema>
export type AppStoreListing = z.infer<typeof appStoreListingSchema>
export type Edition = z.infer<typeof editionSchema>
export type Game = z.infer<typeof gameSchema>
export type Release = z.infer<typeof releaseSchema>
