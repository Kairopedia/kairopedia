import type { VariantProps } from 'class-variance-authority'

import { Button as BaseButton } from '@base-ui/react/button'
import { cva } from 'class-variance-authority'

import { cn } from '@/lib/cn'

export const buttonVariants = cva(
	`
		inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 font-pixel text-xs leading-none whitespace-nowrap
		select-none
		focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-kairo-amber-deep
		disabled:pointer-events-none disabled:opacity-50
		[&_svg]:pointer-events-none [&_svg]:shrink-0
	`,
	{
		defaultVariants: {
			size: 'md',
			variant: 'primary',
		},
		variants: {
			size: {
				'icon': 'size-9',
				'icon-sm': 'size-7',
				'lg': 'h-11 px-5 text-sm',
				'md': 'h-9 px-3.5 text-xs',
				'sm': 'h-7 px-2.5 text-xs',
				'xs': 'h-6 px-2 text-xs',
			},
			variant: {
				destructive: `
					pixel-btn bg-kairo-danger text-white
					hover:bg-kairo-danger-deep
				`,
				emerald: `
					pixel-btn bg-kairo-emerald text-kairo-on-accent
					hover:bg-emerald-300
				`,
				ghost: `
					rounded-[5px] bg-transparent text-kairo-ink-muted transition-colors
					hover:bg-kairo-surface hover:text-kairo-ink
				`,
				link: `
					bg-transparent px-0 text-kairo-amber-deep underline underline-offset-4
					hover:text-kairo-ink
				`,
				outline: `
					pixel-btn-subtle bg-kairo-paper text-kairo-ink
					hover:bg-kairo-surface/45
				`,
				primary: `
					pixel-btn bg-kairo-amber text-kairo-on-accent
					hover:bg-amber-400
				`,
				rose: `
					pixel-btn bg-kairo-rose text-white
					hover:bg-rose-400
				`,
				secondary: `
					pixel-btn-subtle bg-kairo-surface text-kairo-ink
					hover:bg-kairo-surface-deep
				`,
				sky: `
					pixel-btn bg-kairo-sky text-kairo-on-accent
					hover:bg-sky-300
				`,
				violet: `
					pixel-btn bg-kairo-violet text-white
					hover:bg-violet-400
				`,
			},
		},
	},
)

export interface ButtonProps
	extends BaseButton.Props,
	VariantProps<typeof buttonVariants> {}

export function Button({
	className,
	size,
	variant,
	...props
}: ButtonProps) {
	return (
		<BaseButton
			className={cn(buttonVariants({ className, size, variant }))}
			data-size={size ?? 'md'}
			data-slot="button"
			data-variant={variant ?? 'primary'}
			{...props}
		/>
	)
}
