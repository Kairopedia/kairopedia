import { Collapsible as BaseCollapsible } from '@base-ui/react/collapsible'

import { cn } from '@/lib/cn'

export function Collapsible({ className, ...props }: BaseCollapsible.Root.Props) {
	return (
		<BaseCollapsible.Root
			className={cn('flex flex-col gap-2', className)}
			data-slot="collapsible"
			{...props}
		/>
	)
}

export function CollapsibleTrigger({ className, ...props }: BaseCollapsible.Trigger.Props) {
	return (
		<BaseCollapsible.Trigger
			className={cn('cursor-pointer', className)}
			data-slot="collapsible-trigger"
			{...props}
		/>
	)
}

export function CollapsiblePanel({ className, ...props }: BaseCollapsible.Panel.Props) {
	return (
		<BaseCollapsible.Panel
			className={cn('overflow-hidden', className)}
			data-slot="collapsible-panel"
			{...props}
		/>
	)
}
