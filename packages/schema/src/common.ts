import { z } from 'zod'

export const slugSchema = z
	.string()
	.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Must be kebab-case (lowercase letters, digits, hyphens)')

export const partialDateSchema = z
	.string()
	.regex(/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/, 'Must be YYYY, YYYY-MM, or YYYY-MM-DD')

export const localizedTextSchema = z.object({
	'en': z.string().min(1).optional(),
	'ja': z.string().min(1).optional(),
	'zh-Hans': z.string().min(1),
	'zh-Hant': z.string().min(1).optional(),
})

export const otherNameSchema = z.object({
	name: z.string().min(1),
	note: z.string().min(1).optional(),
})

export type OtherName = z.infer<typeof otherNameSchema>

export const platformSchema = z.enum([
	'android',
	'ios',
	'mobile-jp',
	'pc',
	'ps4',
	'steam',
	'switch',
	'switch2',
	'web',
	'xbox',
])

export const catalogTypeSchema = z.enum([
	'activity',
	'award',
	'character',
	'club',
	'commission',
	'competition',
	'console',
	'creator',
	'customer',
	'dish',
	'equipment',
	'facility',
	'furniture',
	'genre',
	'ingredient',
	'item',
	'job',
	'mechanic',
	'monster',
	'office',
	'product',
	'quest',
	'region',
	'research',
	'rival',
	'school',
	'skill',
	'staff',
	'theme',
	'training',
])

export const accentColorSchema = z.enum([
	'amber',
	'emerald',
	'rose',
	'sky',
	'violet',
])

export const verificationMetaSchema = z.object({
	note: z.string().min(1).optional(),
	source: z.string().min(1).optional(),
	sourceVersion: z.string().min(1).optional(),
	verified: z.boolean().default(false),
})

export type AccentColor = z.infer<typeof accentColorSchema>
export type CatalogType = z.infer<typeof catalogTypeSchema>
export type LocalizedText = z.infer<typeof localizedTextSchema>
export type Platform = z.infer<typeof platformSchema>
