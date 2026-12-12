<script lang="ts">
	import { parseRich } from '#lib/volunteerSignupContent.ts';

	// Question text with paragraphs, "- " bullets, **bold** and *italic*. Rendered as elements, never as HTML.
	let { text, class: className = '' }: { text: string; class?: string } = $props();
	const blocks = $derived(parseRich(text));
</script>

<div class="space-y-3 {className}">
	{#each blocks as b, i (i)}
		{#if b.type === 'p'}
			<p>{#each b.spans as s, j (j)}{#if s.bold}<strong>{s.text}</strong>{:else if s.italic}<em>{s.text}</em>{:else}{s.text}{/if}{/each}</p>
		{:else}
			<ul class="list-disc space-y-2 pl-5">
				{#each b.items as item, k (k)}
					<li>{#each item as s, j (j)}{#if s.bold}<strong>{s.text}</strong>{:else if s.italic}<em>{s.text}</em>{:else}{s.text}{/if}{/each}</li>
				{/each}
			</ul>
		{/if}
	{/each}
</div>
