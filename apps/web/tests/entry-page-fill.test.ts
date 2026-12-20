import assert from 'node:assert/strict'

import { it } from 'vitest'

import { fill } from '../worker/fill'

const template = '<h2 title="{{name}}">{{name}}</h2><!--if stats--><dl><!--each stats--><dt>{{label}}</dt><!--if note--><dd>{{note}}</dd><!--/if note--><!--/each stats--></dl><!--/if stats--><!--if note--><p>{{note}}</p><!--/if note-->'

it('escapes entry text and repeats blocks with each item\'s own fields', () => {
	const html = fill(template, {
		name: '"A&B" <i>$&',
		note: '{{name}}',
		stats: [{ label: '售价', note: '最高' }, { label: '人气' }],
	})
	assert.equal(html, '<h2 title="&quot;A&amp;B&quot; &lt;i&gt;$&amp;">&quot;A&amp;B&quot; &lt;i&gt;$&amp;</h2><dl><dt>售价</dt><dd>最高</dd><dt>人气</dt></dl><p>{{name}}</p>')
})

it('drops blocks for missing fields and empty lists', () => {
	assert.equal(fill(template, { name: '甚平', stats: [] }), '<h2 title="甚平">甚平</h2>')
})
