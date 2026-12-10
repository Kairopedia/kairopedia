import { z } from 'zod'

import {
	catalogTypeSchema,
	localizedTextSchema,
	slugSchema,
	verificationMetaSchema,
} from './common.ts'

export const comboRatingSchema = z.enum(['great', 'good', 'normal', 'bad'])

export const comboParticipantSchema = z.object({
	id: slugSchema,
	type: catalogTypeSchema,
})

export const comboSchema = verificationMetaSchema.extend({
	bonus: localizedTextSchema.optional(),
	id: slugSchema,
	items: z.array(comboParticipantSchema).min(2),
	name: localizedTextSchema.optional(),
	rating: comboRatingSchema,
})

export const combosFileSchema = z.object({
	$schema: z.string().optional(),
	combos: z.array(comboSchema),
	game: slugSchema,
	title: localizedTextSchema.optional(),
})

export type Combo = z.infer<typeof comboSchema>
export type ComboParticipant = z.infer<typeof comboParticipantSchema>
export type ComboRating = z.infer<typeof comboRatingSchema>
export type CombosFile = z.infer<typeof combosFileSchema>
