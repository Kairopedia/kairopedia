import { z } from 'zod'

import { slugSchema } from './common.ts'

export const officialSourceSchema = z.enum([
	'app-store',
	'google-play',
	'kairosoft',
	'steam',
])

export const officialDescriptionSchema = z.object({
	lang: z.enum(['ja', 'zh-Hans', 'zh-Hant']),
	source: officialSourceSchema,
	text: z.string().min(1),
})

export const officialScreenshotSchema = z.object({
	file: z.string().regex(/^[\w.-]+\.(?:gif|jpe?g|png|webp)$/, 'screenshot must be a local image filename inside official/'),
	height: z.number().int().positive(),
	source: officialSourceSchema,
	width: z.number().int().positive(),
})

export const officialMediaSchema = z.object({
	$schema: z.string().optional(),
	copyright: z.string().min(1).default('© Kairosoft'),
	description: officialDescriptionSchema.optional(),
	game: slugSchema,
	officialUrl: z.url().optional(),
	screenshots: z.array(officialScreenshotSchema).default([]),
})

export type OfficialDescription = z.infer<typeof officialDescriptionSchema>
export type OfficialMedia = z.infer<typeof officialMediaSchema>
export type OfficialScreenshot = z.infer<typeof officialScreenshotSchema>
export type OfficialSource = z.infer<typeof officialSourceSchema>
