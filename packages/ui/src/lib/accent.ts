import type { ButtonProps } from '@/components/button'
import type { ToggleProps } from '@/components/toggle'

export const KAIRO_ACCENTS = [
	'amber',
	'emerald',
	'rose',
	'sky',
	'violet',
] as const

export type KairoAccent = (typeof KAIRO_ACCENTS)[number]

export interface AccentStyle {
	bannerBg: string
	buttonVariant: Extract<NonNullable<ButtonProps['variant']>, 'emerald' | 'primary' | 'rose' | 'sky' | 'violet'>
	tabActive: string
	text: string
	toggleVariant: Extract<NonNullable<ToggleProps['variant']>, 'default' | 'emerald' | 'rose' | 'sky' | 'violet'>
}

export const ACCENT_STYLE: Record<KairoAccent, AccentStyle> = {
	amber: {
		bannerBg: 'from-kairo-amber-soft/55 to-kairo-paper',
		buttonVariant: 'primary',
		tabActive: 'data-active:border-kairo-amber-deep data-active:text-kairo-amber-deep',
		text: 'text-kairo-amber-deep',
		toggleVariant: 'default',
	},
	emerald: {
		bannerBg: 'from-kairo-emerald-soft/55 to-kairo-paper',
		buttonVariant: 'emerald',
		tabActive: 'data-active:border-kairo-emerald-deep data-active:text-kairo-emerald-deep',
		text: 'text-kairo-emerald-deep',
		toggleVariant: 'emerald',
	},
	rose: {
		bannerBg: 'from-kairo-rose-soft/60 to-kairo-paper',
		buttonVariant: 'rose',
		tabActive: 'data-active:border-kairo-rose-deep data-active:text-kairo-rose-deep',
		text: 'text-kairo-rose-deep',
		toggleVariant: 'rose',
	},
	sky: {
		bannerBg: 'from-kairo-sky-soft/60 to-kairo-paper',
		buttonVariant: 'sky',
		tabActive: 'data-active:border-kairo-sky-deep data-active:text-kairo-sky-deep',
		text: 'text-kairo-sky-deep',
		toggleVariant: 'sky',
	},
	violet: {
		bannerBg: 'from-kairo-violet-soft/55 to-kairo-paper',
		buttonVariant: 'violet',
		tabActive: 'data-active:border-kairo-violet-deep data-active:text-kairo-violet-deep',
		text: 'text-kairo-violet-deep',
		toggleVariant: 'violet',
	},
}
