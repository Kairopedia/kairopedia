import { z } from 'zod'

import {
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
	catalogTypes: z.array(catalogTypeSchema).default([]),
	hasCombos: z.boolean().default(false),
	id: slugSchema,
	names: localizedTextSchema,
	releases: z.array(releaseSchema).default([]),
	summary: localizedTextSchema.optional(),
	tags: z.array(slugSchema).default([]),
})

export type Game = z.infer<typeof gameSchema>
export type Release = z.infer<typeof releaseSchema>
