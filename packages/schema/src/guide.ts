import { z } from 'zod'

import { comboParticipantSchema } from './combo.ts'
import { slugSchema } from './common.ts'

const basicsLinkSchema = z.discriminatedUnion('page', [
	comboParticipantSchema.extend({ page: z.literal('catalog') }),
	comboParticipantSchema.extend({
		count: z.int().positive(),
		label: z.string().trim().min(1),
		page: z.literal('combos'),
	}),
])

export const gameBasicsSchema = z.object({
	sources: z.array(z.url({ hostname: /^wikiwiki\.jp$/, protocol: /^https?$/ })),
	topics: z.array(z.object({
		entries: z.array(z.object({
			answer: z.string().trim().min(1),
			links: z.array(basicsLinkSchema).min(1).optional(),
			question: z.string().trim().min(1),
			source: z.string().trim().min(1).optional(),
		})).min(1),
		/** Where the topic's answers come from, such as a game version and data files. Not shown to readers. */
		source: z.string().trim().min(1).optional(),
		title: z.string().trim().min(1),
	})).min(1),
}).refine(({ sources, topics }) => sources.length > 0 || topics.every(topic =>
	topic.source || topic.entries.every(entry => entry.source || entry.links?.length)), {
	message: 'Each topic needs game data, linked entries or a WikiWiki source',
})

export const guideFrontmatterSchema = z.object({
	author: z.string().min(1).optional(),
	date: z.coerce.date(),
	draft: z.boolean().default(false),
	game: slugSchema,
	summary: z.string().min(1),
	tags: z.array(z.string().min(1)).default([]),
	title: z.string().min(1),
	updated: z.coerce.date().optional(),
})

export const newsFrontmatterSchema = z.object({
	date: z.coerce.date(),
	draft: z.boolean().default(false),
	games: z.array(slugSchema).default([]),
	summary: z.string().min(1),
	tags: z.array(z.string().min(1)).default([]),
	title: z.string().min(1),
})

export const devlogFrontmatterSchema = z.object({
	date: z.coerce.date(),
	draft: z.boolean().default(false),
	summary: z.string().min(1),
	tags: z.array(z.string().min(1)).default([]),
	title: z.string().min(1),
})

export type DevlogFrontmatter = z.infer<typeof devlogFrontmatterSchema>
export type GuideFrontmatter = z.infer<typeof guideFrontmatterSchema>
export type NewsFrontmatter = z.infer<typeof newsFrontmatterSchema>
