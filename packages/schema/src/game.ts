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

const gridSide = z.number().int().min(1).max(70)
const gridPreset = z.object({
	blocked: z.array(z.object({
		label: z.string().min(1),
		x: z.number().int().nonnegative(),
		y: z.number().int().nonnegative(),
	})).default([]),
	h: gridSide,
	id: slugSchema,
	label: z.string().min(1),
	note: z.string().optional(),
	source: z.string().min(1),
	w: gridSide,
}).refine(({ blocked, h, w }) => blocked.every(cell => cell.x < w && cell.y < h)
	&& new Set(blocked.map(cell => cell.y * w + cell.x)).size === blocked.length, 'Invalid or duplicate blocked cell')

export const gameSchema = verificationMetaSchema.extend({
	$schema: z.string().optional(),
	accent: accentColorSchema.default('amber'),
	appStore: z.array(appStoreListingSchema).default([]),
	catalogTypes: z.array(catalogTypeSchema).default([]),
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
	names: localizedTextSchema,
	otherNames: z.array(otherNameSchema).default([]),
	releases: z.array(releaseSchema).default([]),
	series: slugSchema.optional(),
	summary: localizedTextSchema.optional(),
	tags: z.array(slugSchema).default([]),
})

export type AppStoreListing = z.infer<typeof appStoreListingSchema>
export type Edition = z.infer<typeof editionSchema>
export type Game = z.infer<typeof gameSchema>
export type Release = z.infer<typeof releaseSchema>
