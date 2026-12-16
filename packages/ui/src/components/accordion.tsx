import { Accordion as BaseAccordion } from '@base-ui/react/accordion'

import { PixelChevronDownIcon } from '@/icons'
import { cn } from '@/lib/cn'

export function Accordion({ className, ...props }: BaseAccordion.Root.Props) {
	return (
		<BaseAccordion.Root
			className={cn('flex w-full flex-col gap-2.5', className)}
			data-slot="accordion"
			{...props}
		/>
	)
}

export function AccordionItem({ className, ...props }: BaseAccordion.Item.Props) {
	return (
		<BaseAccordion.Item
			className={cn('pixel-window bg-kairo-paper', className)}
			data-slot="accordion-item"
			{...props}
		/>
	)
}

export function AccordionTrigger({ children, className, ...props }: BaseAccordion.Trigger.Props) {
	return (
		<BaseAccordion.Header className="flex" data-slot="accordion-header">
			<BaseAccordion.Trigger
				className={cn(
					`
						group flex flex-1 cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left
						font-pixel text-xs text-kairo-ink transition-colors
						hover:bg-kairo-amber-soft/45
						focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-kairo-amber-deep
						disabled:pointer-events-none disabled:opacity-45
						data-panel-open:border-b-2 data-panel-open:border-kairo-border-soft data-panel-open:bg-kairo-surface/55
					`,
					className,
				)}
				data-slot="accordion-trigger"
				{...props}
			>
				<span>{children}</span>
				<PixelChevronDownIcon className="
					size-3.5 shrink-0 text-kairo-ink-muted transition-transform duration-100
					group-data-panel-open:rotate-180
				"
				/>
			</BaseAccordion.Trigger>
		</BaseAccordion.Header>
	)
}

export function AccordionPanel({ children, className, ...props }: BaseAccordion.Panel.Props) {
	return (
		<BaseAccordion.Panel
			className={cn(
				'overflow-hidden text-xs/relaxed text-kairo-ink-muted',
				className,
			)}
			data-slot="accordion-panel"
			{...props}
		>
			<div className="px-4 py-3">{children}</div>
		</BaseAccordion.Panel>
	)
}
