import { z } from 'zod'

import {
	catalogTypeSchema,
	localizedTextSchema,
	slugSchema,
	verificationMetaSchema,
} from './common.ts'

export const catalogItemSchema = verificationMetaSchema.extend({
	category: z.string().min(1).optional(),
	description: localizedTextSchema.optional(),
	id: slugSchema,
	names: localizedTextSchema,
	stats: z.record(z.string(), z.union([z.boolean(), z.number(), z.string()])).optional(),
	tags: z.array(slugSchema).default([]),
	unlock: localizedTextSchema.optional(),
})

export const catalogFileSchema = z.object({
	$schema: z.string().optional(),
	game: slugSchema,
	items: z.array(catalogItemSchema),
	type: catalogTypeSchema,
})

export type CatalogFile = z.infer<typeof catalogFileSchema>
export type CatalogItem = z.infer<typeof catalogItemSchema>
