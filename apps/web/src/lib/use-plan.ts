import type { Draft, DraftRef } from '@/lib/layout-drafts'
import type { PlannerGame } from '@/lib/layout-game'
import type { PlannerPlan } from '@/lib/layout-plan'

import { useEffect, useRef, useState } from 'react'

import { saveDraft } from '@/lib/layout-drafts'
import { encodePlan } from '@/lib/layout-plan'

interface Steps {
	future: PlannerPlan[]
	/** Consecutive changes with the same name, such as typing a label, undo as one step. */
	merge?: string | undefined
	past: PlannerPlan[]
	plan: PlannerPlan
}

function writeAddress(text: string, ref: DraftRef) {
	// Opening a shelf or upgrading an old link can change the address before the first edit.
	const draft = ref.seen === text ? { id: ref.id } : ref
	history.replaceState({ ...history.state, draft, mine: true }, '', `#plan=${text}`)
}

/** The plan being edited. Every change can be undone, is saved on this device, and shows up in the address bar. */
export function usePlan({ anchor, id: game }: PlannerGame, opened: PlannerPlan, draft?: Draft) {
	const [steps, setSteps] = useState<Steps>({ future: [], past: [], plan: opened })
	const [saved, setSaved] = useState<boolean | undefined>(draft && true)
	const [start] = useState(() => ({ id: draft?.id ?? Date.now(), seen: draft?.plan }))
	const draftRef = useRef(start)
	const text = encodePlan(steps.plan, anchor)

	const show = (next: Steps) => {
		const written = encodePlan(next.plan, anchor)
		const { id, seen } = draftRef.current
		const kept = saveDraft(game, id, written, seen)
		if (kept !== undefined) {
			draftRef.current = { id: kept, seen: written }
		}
		setSaved(kept !== undefined)
		setSteps(next)
		return next.plan
	}

	useEffect(() => {
		// A held arrow key makes more changes than Safari lets a page write to its address.
		const timer = setTimeout(writeAddress, 200, text, draftRef.current)
		return () => clearTimeout(timer)
	}, [text])

	return {
		canRedo: steps.future.length > 0,
		canUndo: steps.past.length > 0,
		change: (plan: PlannerPlan, merge?: string) => {
			if (encodePlan(plan, anchor) !== text) {
				show({ future: [], merge, past: merge && merge === steps.merge ? steps.past : [...steps.past, steps.plan], plan })
			}
		},
		plan: steps.plan,
		/** Returns the plan it goes on to, as `undo` returns the one it goes back to. */
		redo: () => {
			const [plan, ...future] = steps.future
			return show({ future, past: [...steps.past, steps.plan], plan: plan! })
		},
		/** Whether the plan is on this device. Undefined until it first changes. */
		saved,
		/** Brings the address up to date before another page goes on top of it. */
		settle: () => writeAddress(text, draftRef.current),
		undo: () => show({ future: [steps.plan, ...steps.future], past: steps.past.slice(0, -1), plan: steps.past.at(-1)! }),
	}
}
