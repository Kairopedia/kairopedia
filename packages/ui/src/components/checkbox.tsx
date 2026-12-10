import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox'
import { CheckboxGroup as BaseCheckboxGroup } from '@base-ui/react/checkbox-group'

import { PixelCheckIcon, PixelMinusIcon } from '@/icons'
import { cn } from '@/lib/cn'

export function Checkbox({ className, ...props }: BaseCheckbox.Root.Props) {
	return (
		<BaseCheckbox.Root
			className={cn(
				`
					peer inline-flex size-5 shrink-0 cursor-pointer items-center justify-center pixel-well bg-kairo-paper text-kairo-on-accent
					focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-kairo-amber-deep
					disabled:cursor-not-allowed disabled:opacity-50
					data-checked:bg-kairo-amber
					data-indeterminate:bg-kairo-amber-soft data-indeterminate:text-kairo-amber-ink
				`,
				className,
			)}
			data-slot="checkbox"
			{...props}
		>
			<BaseCheckbox.Indicator
				className="
					flex items-center justify-center text-current
					data-unchecked:hidden
				"
				render={(indicatorProps, state) => (
					<span {...indicatorProps}>
						{state.indeterminate
							? <PixelMinusIcon className="size-3.5" />
							: <PixelCheckIcon className="size-3.5" />}
					</span>
				)}
				data-slot="checkbox-indicator"
			/>
		</BaseCheckbox.Root>
	)
}

export function CheckboxGroup({ className, ...props }: BaseCheckboxGroup.Props) {
	return (
		<BaseCheckboxGroup
			className={cn('flex flex-col gap-2.5', className)}
			data-slot="checkbox-group"
			{...props}
		/>
	)
}
