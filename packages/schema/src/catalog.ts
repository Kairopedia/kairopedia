import { z } from 'zod'

import {
	catalogTypeSchema,
	localizedTextSchema,
	otherNameSchema,
	slugSchema,
	verificationMetaSchema,
} from './common.ts'

export const catalogItemSchema = verificationMetaSchema.extend({
	category: z.string().min(1).optional(),
	description: localizedTextSchema.optional(),
	/** Ids from `game.editions`, set only when the entry exists in some editions and not others. */
	editions: z.array(slugSchema).min(1).optional(),
	editorComment: z.object({
		sticker: z.enum([
			'xat',
			'laugh',
			'love',
			'shy',
			'wink',
			'puzzled',
			'shocked',
			'speechless',
			'sweat',
			'cry',
			'angry',
			'sleepy',
			'dizzy',
			'trophy',
			'gift',
			'letter',
			'wand',
			'magnifier',
			'camera',
			'boba',
			'ice-cream',
			'rice-ball',
			'flag',
			'coffee',
			'flask',
		]).default('xat'),
		text: z.string().trim().min(1),
	}).optional(),
	id: slugSchema,
	names: localizedTextSchema,
	otherNames: z.array(otherNameSchema).default([]),
	stats: z.record(z.string(), z.union([z.boolean(), z.number(), z.string()])).optional(),
	tags: z.array(slugSchema).default([]),
	unlock: localizedTextSchema.optional(),
})

export const catalogFileSchema = z.object({
	$schema: z.string().optional(),
	columns: z.record(z.string().min(1), z.object({
		label: z.string().trim().min(1),
		suffix: z.string().default(''),
	})).optional(),
	game: slugSchema,
	highlights: z.array(z.string().min(1)).max(2).optional(),
	items: z.array(catalogItemSchema),
	label: z.string().trim().min(1).optional(),
	type: catalogTypeSchema,
}).refine(({ highlights = [], items }) =>
	new Set(highlights).size === highlights.length && highlights.every(key => items.some(item => item.stats?.[key] !== undefined)), { message: 'Highlights must be distinct stat keys present in the catalog', path: ['highlights'] })

export type CatalogFile = z.infer<typeof catalogFileSchema>
export type CatalogItem = z.infer<typeof catalogItemSchema>
