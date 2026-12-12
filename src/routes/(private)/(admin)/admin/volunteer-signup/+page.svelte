<script lang="ts">
	import { Button, Checkbox, Input, Label, Textarea } from 'flowbite-svelte';
	import { toast } from 'svelte-sonner';
	import { invalidateAll } from '$app/navigation';
	import { callAction } from '#lib/client/callAction.ts';
	import { QUESTIONS, type SignupContent } from '#lib/volunteerSignupContent.ts';

	let { data } = $props();

	// The editor works on its own copy; Save sends it all at once
	// svelte-ignore state_referenced_locally
	let c = $state<SignupContent>(structuredClone(data.content));
	// the choices are edited as one per line
	// svelte-ignore state_referenced_locally
	let choiceText = $state<Record<string, string>>(Object.fromEntries(QUESTIONS.map((m) => [m.key, data.content.questions[m.key].choices.join('\n')])));
	let busy = $state(false);

	function load(content: SignupContent) {
		c = structuredClone(content);
		choiceText = Object.fromEntries(QUESTIONS.map((m) => [m.key, content.questions[m.key].choices.join('\n')]));
	}

	async function save() {
		busy = true;
		const out = structuredClone($state.snapshot(c));
		for (const m of QUESTIONS) out.questions[m.key].choices = choiceText[m.key].split('\n').map((s) => s.trim()).filter(Boolean);
		const r = await callAction('save', { content: JSON.stringify(out) });
		busy = false;
		toast(r.ok ? 'Saved. The sign-up page now shows this wording.' : r.message);
		if (r.ok) await invalidateAll();
	}

	async function reset() {
		if (!confirm('Go back to the built-in wording? Your changes to the sign-up page text will be lost.')) return;
		busy = true;
		const r = await callAction('reset', {});
		busy = false;
		if (!r.ok) return void toast(r.message);
		load(r.data.content);
		toast('Back to the built-in wording');
		await invalidateAll();
	}

	const pageNames = ['Page 1', 'Page 2', 'Page 3', 'Page 4'];
	const h = 'font-semibold text-gray-900 dark:text-white';
</script>

<div class="space-y-4 p-4 sm:p-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h2 class="section-title">Volunteer sign-up page</h2>
			<p class="hint">
				The wording of <a class="text-blue-700 underline dark:text-blue-400" href="/volunteer-signup" target="_blank" rel="noopener">/volunteer-signup</a>.
				You can change the text, the choices and which answers are required. The roles people choose from are set in the Volunteer roles tab.
			</p>
			<p class="hint">In question text, leave a blank line between paragraphs, start a line with “- ” for a bullet, and use **bold** or *italic*.</p>
		</div>
		<div class="flex gap-2">
			<Button color="blue" disabled={busy} onclick={save}>{busy ? 'Saving…' : 'Save'}</Button>
			<Button outline color="dark" disabled={busy} onclick={reset}>Restore built-in wording</Button>
		</div>
	</div>

	<details class="rounded-lg border border-gray-200 p-4 dark:border-gray-700" open>
		<summary class="{h} cursor-pointer">Heading and welcome page</summary>
		<div class="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
			<div class="md:col-span-2"><Label for="ft">Form title</Label><Input id="ft" bind:value={c.formTitle} /></div>
			<div><Label for="ct">Contact line</Label><Input id="ct" bind:value={c.contactText} /></div>
			<div><Label for="ce">Contact email</Label><Input id="ce" type="email" bind:value={c.contactEmail} /></div>
			<div class="md:col-span-2"><Label for="it">Welcome heading</Label><Input id="it" bind:value={c.introTitle} /></div>
			<div class="md:col-span-2"><Label for="in">Welcome text</Label><Textarea id="in" rows={9} bind:value={c.intro} /></div>
			<div><Label for="sb">Button on the welcome page</Label><Input id="sb" bind:value={c.startButton} /></div>
		</div>
	</details>

	<details class="rounded-lg border border-gray-200 p-4 dark:border-gray-700">
		<summary class="{h} cursor-pointer">Page titles and buttons</summary>
		<div class="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
			{#each pageNames as p, i (p)}
				<div><Label for="pt{i}">{p} title</Label><Input id="pt{i}" bind:value={c.pages[i]} /></div>
			{/each}
			<div><Label for="nb">Next button</Label><Input id="nb" bind:value={c.nextButton} /></div>
			<div><Label for="bb">Back button</Label><Input id="bb" bind:value={c.backButton} /></div>
			<div><Label for="sub">Submit button</Label><Input id="sub" bind:value={c.submitButton} /></div>
		</div>
	</details>

	{#each pageNames as p, i (p)}
		<details class="rounded-lg border border-gray-200 p-4 dark:border-gray-700">
			<summary class="{h} cursor-pointer">{p}: {c.pages[i]} — questions</summary>
			<div class="mt-3 space-y-6">
				{#each QUESTIONS.filter((m) => m.page === i) as m (m.key)}
					{@const q = c.questions[m.key]}
					<div class="space-y-2 rounded-md bg-gray-50 p-3 dark:bg-gray-900">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<div class={h}>{m.name}</div>
							{#if m.alwaysRequired}
								<span class="hint">Always required</span>
							{:else}
								<label class="check-label"><Checkbox bind:checked={q.required} />Required</label>
							{/if}
						</div>
						<div><Label for="l{m.key}">Question</Label><Textarea id="l{m.key}" rows={m.key === 'mission' ? 14 : 3} bind:value={q.label} /></div>
						{#if m.kind !== 'grid' && m.key !== 'name' && m.key !== 'phone' && m.key !== 'email' && m.key !== 'address'}
							<div><Label for="h{m.key}">Smaller text under the question (optional)</Label><Input id="h{m.key}" bind:value={q.help} /></div>
						{/if}
						{#if m.choices}
							<div>
								<Label for="c{m.key}">Choices (one per line)</Label>
								<Textarea id="c{m.key}" rows={Math.max(3, q.choices.length + 1)} bind:value={choiceText[m.key]} />
							</div>
						{/if}
						{#if m.choices || m.kind === 'roles'}
							<label class="check-label"><Checkbox bind:checked={q.allowOther} />Offer an “Other” choice with a box to type in</label>
						{/if}
						{#if m.kind === 'roles'}
							<p class="hint">The checkboxes are the volunteer roles from the Volunteer roles tab.</p>
						{/if}
					</div>
				{/each}
			</div>
		</details>
	{/each}

	<details class="rounded-lg border border-gray-200 p-4 dark:border-gray-700">
		<summary class="{h} cursor-pointer">Thank-you message</summary>
		<div class="mt-3 space-y-3">
			<div><Label for="tt">Heading</Label><Input id="tt" bind:value={c.thanksTitle} /></div>
			<div><Label for="tb">Message</Label><Textarea id="tb" rows={4} bind:value={c.thanks} /></div>
		</div>
	</details>

	<div class="flex gap-2">
		<Button color="blue" disabled={busy} onclick={save}>{busy ? 'Saving…' : 'Save'}</Button>
	</div>
</div>
