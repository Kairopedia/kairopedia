export type Fields = Record<string, unknown>

const ESCAPES: Record<string, string> = { '"': '&quot;', '&': '&amp;', '\'': '&#39;', '<': '&lt;', '>': '&gt;' }
const TOKEN = /<!--(if|each) (\w+)-->([\s\S]*?)<!--\/\1 \2-->|\{\{(\w+)\}\}/g

/** Fills `{{field}}`, keeps `<!--if field-->` blocks when the field is set, and repeats `<!--each field-->` blocks per item. */
export function fill(template: string, fields: Fields): string {
	return template.replace(TOKEN, (_, block?: string, key?: string, inner?: string, name?: string) => {
		if (name) {
			return String(fields[name] ?? '').replace(/["&'<>]/g, char => ESCAPES[char]!)
		}
		const value = fields[key!]
		if (block === 'each') {
			return (value as Fields[] | undefined ?? []).map(item => fill(inner!, item)).join('')
		}
		return (Array.isArray(value) ? value.length : value) ? fill(inner!, fields) : ''
	})
}
