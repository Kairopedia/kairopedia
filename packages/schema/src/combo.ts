import { z } from 'zod'

import {
	catalogTypeSchema,
	localizedTextSchema,
	slugSchema,
	verificationMetaSchema,
} from './common.ts'

/**
 * Ordered from best to worst. `creative` is a gamble (it can help or hurt), so it
 * sits below the tiers that always help; `poor` is a mild penalty, `bad` a heavy one.
 */
export const comboRatingSchema = z.enum(['great', 'good', 'creative', 'normal', 'poor', 'bad'])

export const comboParticipantSchema = z.object({
	id: slugSchema,
	type: catalogTypeSchema,
})

/** What goes into one slot of a combo. */
export const comboItemSchema = comboParticipantSchema.extend({
	/** Ids of the same type that fill the slot just as well. */
	or: z.array(slugSchema).min(1).optional(),
})

export const comboSchema = verificationMetaSchema.extend({
	bonus: localizedTextSchema.optional(),
	/** Ids from `game.editions`, set only when the combo exists in some editions and not others. */
	editions: z.array(slugSchema).min(1).optional(),
	/** The floor the zone must have, set only when the combo needs one. */
	floor: comboParticipantSchema.optional(),
	id: slugSchema,
	items: z.array(comboItemSchema).min(2),
	name: localizedTextSchema.optional(),
	rating: comboRatingSchema,
})

export const combosFileSchema = z.object({
	$schema: z.string().optional(),
	combos: z.array(comboSchema),
	connectors: z.partialRecord(comboRatingSchema, localizedTextSchema).optional(),
	game: slugSchema,
	ratingLabels: z.partialRecord(comboRatingSchema, localizedTextSchema).optional(),
	title: localizedTextSchema.optional(),
})

export type Combo = z.infer<typeof comboSchema>
export type ComboParticipant = z.infer<typeof comboParticipantSchema>
export type ComboRating = z.infer<typeof comboRatingSchema>
export type CombosFile = z.infer<typeof combosFileSchema>

/** Every entry that can go into a combo, counting all that fit the same slot. */
export function comboParticipants({ items }: Pick<Combo, 'items'>): ComboParticipant[] {
	return items.flatMap(({ id, or = [], type }) => [id, ...or].map(id => ({ id, type })))
}
