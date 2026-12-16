import { Radio as BaseRadio } from '@base-ui/react/radio'
import { RadioGroup as BaseRadioGroup } from '@base-ui/react/radio-group'

import { cn } from '@/lib/cn'

export function RadioGroup({ className, ...props }: BaseRadioGroup.Props) {
	return (
		<BaseRadioGroup
			className={cn('flex flex-col gap-2.5', className)}
			data-slot="radio-group"
			{...props}
		/>
	)
}

export function RadioItem({ className, ...props }: BaseRadio.Root.Props) {
	return (
		<BaseRadio.Root
			className={cn(
				`
					inline-flex size-5 shrink-0 cursor-pointer items-center justify-center pixel-well bg-kairo-paper
					focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-kairo-amber-deep
					disabled:cursor-not-allowed disabled:opacity-50
					data-checked:bg-kairo-amber-soft
				`,
				className,
			)}
			data-slot="radio-item"
			{...props}
		>
			<BaseRadio.Indicator
				className="
					flex size-2.5 bg-kairo-ink
					data-unchecked:hidden
				"
				data-slot="radio-indicator"
			/>
		</BaseRadio.Root>
	)
}
