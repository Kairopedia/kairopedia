import { z } from 'zod'

import { catalogTypeSchema, localizedTextSchema, slugSchema, verificationMetaSchema } from './common.ts'
import { MAX_SIDE } from './grid.ts'

const cellSchema = z.number().int().min(0)
const spanSchema = z.number().int().min(1)

/** A catalog entry that a tile or a zone stands for. */
export const layoutRefSchema = z.object({
	id: slugSchema,
	type: catalogTypeSchema,
})

/**
 * Who made the layout and on what terms it is shown. A credit line alone is not permission:
 * `permission` records what the author agreed to, and only `granted` or `own` may be published.
 */
export const layoutCreditSchema = z.object({
	author: z.string().trim().min(1),
	note: z.string().trim().min(1).optional(),
	permission: z.enum(['granted', 'own']),
	url: z.url({ protocol: /^https$/ }).optional(),
})

/** A rectangle of the grid, such as one apartment, that shares a floor and counts combos together. */
export const layoutZoneSchema = z.object({
	floor: layoutRefSchema.optional(),
	h: spanSchema,
	id: slugSchema,
	label: localizedTextSchema.optional(),
	w: spanSchema,
	x: cellSchema,
	y: cellSchema,
})

/** One placed piece. `ref` links it to its catalog entry; `label` is for pieces the catalog does not list. */
export const layoutTileSchema = z.object({
	direction: z.int().min(0).max(3).optional(),
	h: spanSchema,
	label: z.string().trim().min(1).optional(),
	plot: z.object({ body: z.array(cellSchema).min(1), gate: z.array(cellSchema).min(1) }).optional(),
	ref: layoutRefSchema.optional(),
	turned: z.boolean().optional(),
	w: spanSchema,
	x: cellSchema,
	y: cellSchema,
}).refine(tile => tile.ref !== undefined || tile.label !== undefined, { message: 'A tile needs a ref or a label' })

export const layoutFileSchema = verificationMetaSchema.extend({
	$schema: z.string().optional(),
	credit: layoutCreditSchema,
	/** A made-up arrangement that shows how the map works, not a recommended layout. */
	demo: z.boolean().default(false),
	game: slugSchema,
	grid: z.object({
		h: spanSchema.max(MAX_SIDE),
		w: spanSchema.max(MAX_SIDE),
	}),
	id: slugSchema,
	obstacles: z.boolean().optional(),
	open: z.array(z.string()).optional(),
	preset: slugSchema.optional(),
	sections: z.array(z.object({ kind: z.enum(['D', 'F', 'U']), left: cellSchema, right: cellSchema })).optional(),
	summary: localizedTextSchema.optional(),
	terrain: z.record(z.string().regex(/^(?:0|[1-9]\d*)$/), z.int().nonnegative()).optional(),
	tiles: z.array(layoutTileSchema),
	title: localizedTextSchema,
	zones: z.array(layoutZoneSchema).default([]),
}).refine(layout => layout.tiles.length || layout.sections?.length || Object.keys(layout.terrain ?? {}).length, 'A layout needs tiles, station sections or terrain edits')

export type LayoutCredit = z.infer<typeof layoutCreditSchema>
export type LayoutFile = z.infer<typeof layoutFileSchema>
export type LayoutRef = z.infer<typeof layoutRefSchema>
export type LayoutTile = z.infer<typeof layoutTileSchema>
export type LayoutZone = z.infer<typeof layoutZoneSchema>
