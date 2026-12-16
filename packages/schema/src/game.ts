import { z } from 'zod'

import {
	accentColorSchema,
	catalogTypeSchema,
	localizedTextSchema,
	otherNameSchema,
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

export const appStoreListingSchema = z.object({
	edition: z.enum(['dx', 'plus', 'sp', 'standard']),
	id: z.string().regex(/^\d+$/, 'App Store id must be numeric'),
	inAppPurchases: z.boolean(),
	languages: z.array(z.string().regex(/^[a-z]{2}(?:-[A-Z][a-z]{3})?$/, 'Must be a language tag such as ja or zh-Hant')).min(1),
	name: z.string().min(1).optional(),
	pricing: z.enum(['apple-arcade', 'free', 'paid']),
	releaseDate: partialDateSchema,
	storefronts: z.array(z.string().regex(/^[a-z]{2}$/, 'Must be a lowercase storefront code such as jp')).min(1),
})

export const gameSchema = verificationMetaSchema.extend({
	$schema: z.string().optional(),
	accent: accentColorSchema.default('amber'),
	appStore: z.array(appStoreListingSchema).default([]),
	catalogTypes: z.array(catalogTypeSchema).default([]),
	hasCombos: z.boolean().default(false),
	icon: z.string().regex(/^[\w.-]+\.(?:gif|jpe?g|png|webp)$/, 'icon must be a local image filename').optional(),
	id: slugSchema,
	names: localizedTextSchema,
	otherNames: z.array(otherNameSchema).default([]),
	releases: z.array(releaseSchema).default([]),
	series: slugSchema.optional(),
	summary: localizedTextSchema.optional(),
	tags: z.array(slugSchema).default([]),
})

export type AppStoreListing = z.infer<typeof appStoreListingSchema>
export type Game = z.infer<typeof gameSchema>
export type Release = z.infer<typeof releaseSchema>
