import { z } from 'zod'

import { slugSchema } from './common.ts'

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

export type GuideFrontmatter = z.infer<typeof guideFrontmatterSchema>
export type NewsFrontmatter = z.infer<typeof newsFrontmatterSchema>
