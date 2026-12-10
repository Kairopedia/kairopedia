import { z } from 'zod'

import {
	accentColorSchema,
	catalogTypeSchema,
	localizedTextSchema,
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

export const gameSchema = verificationMetaSchema.extend({
	$schema: z.string().optional(),
	accent: accentColorSchema.default('amber'),
	appStoreId: z.string().regex(/^\d+$/, 'appStoreId must be numeric').optional(),
	catalogTypes: z.array(catalogTypeSchema).default([]),
	hasCombos: z.boolean().default(false),
	icon: z.string().regex(/^[\w.-]+\.(?:gif|jpe?g|png|webp)$/, 'icon must be a local image filename').optional(),
	id: slugSchema,
	names: localizedTextSchema,
	releases: z.array(releaseSchema).default([]),
	summary: localizedTextSchema.optional(),
	tags: z.array(slugSchema).default([]),
})

export type Game = z.infer<typeof gameSchema>
export type Release = z.infer<typeof releaseSchema>
