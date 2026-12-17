<script lang="ts">
	import { Button, Checkbox, Input, Label, Textarea } from 'flowbite-svelte';
	import { toast } from 'svelte-sonner';
	import { invalidateAll } from '$app/navigation';
	import { callAction } from '#lib/client/callAction.ts';
	import { MAX_QUESTIONS, QUESTION_TYPES, newQuestionId, type Question, type SignupContent } from '#lib/volunteerSignupContent.ts';

	let { data } = $props();

	// The editor works on its own copy; Save sends it all at once. Choices are edited as one per line.
	type Editable = Omit<Question, 'choices'> & { choices: string };
	type Draft = Omit<SignupContent, 'questions' | 'languageChoices'> & { questions: Editable[]; languageChoices: string };

	const toDraft = (c: SignupContent): Draft => ({
		...structuredClone(c),
		languageChoices: c.languageChoices.join('\n'),
		questions: c.questions.map((q) => ({ ...q, choices: q.choices.join('\n') }))
	});
	const lines = (t: string) => t.split('\n').map((s) => s.trim()).filter(Boolean);

	// svelte-ignore state_referenced_locally
	let c = $state<Draft>(toDraft(data.content));
	let busy = $state(false);

	async function save() {
		busy = true;
		const d = $state.snapshot(c);
		const out: SignupContent = {
			...d,
			languageChoices: lines(d.languageChoices),
			questions: d.questions.map((q) => ({ ...q, choices: lines(q.choices) }))
		};
		const r = await callAction('save', { content: JSON.stringify(out) });
		busy = false;
		toast(r.ok ? 'Saved. The sign-up page now shows this wording.' : r.message);
		if (r.ok) await invalidateAll();
	}

	async function reset() {
		if (!confirm('Go back to the built-in wording and questions? Your changes to the sign-up page will be lost.')) return;
		busy = true;
		const r = await callAction('reset', {});
		busy = false;
		if (!r.ok) return void toast(r.message);
		c = toDraft(r.data.content);
		toast('Back to the built-in wording');
		await invalidateAll();
	}

	function addQuestion() {
		if (c.questions.length >= MAX_QUESTIONS) return void toast(`A questionnaire can have up to ${MAX_QUESTIONS} questions.`);
		c.questions.push({ id: newQuestionId(), type: 'single', label: '', help: '', required: false, choices: '', allowOther: false });
	}
	function remove(i: number) {
		const q = c.questions[i];
		if (!confirm(`Delete this question${q.label ? `: “${q.label.slice(0, 60)}”` : ''}? Answers already saved are kept.`)) return;
		c.questions.splice(i, 1);
	}
	function move(i: number, by: -1 | 1) {
		const j = i + by;
		if (j < 0 || j >= c.questions.length) return;
		[c.questions[i], c.questions[j]] = [c.questions[j], c.questions[i]];
	}

	const h = 'font-semibold text-gray-900 dark:text-white';
	const sel = 'block w-full rounded-lg border border-gray-300 bg-gray-50 p-2.5 text-sm text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white';
</script>

<div class="space-y-4 p-4 sm:p-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h2 class="section-title">Volunteer sign-up page</h2>
			<p class="hint">
				The wording of <a class="text-blue-700 underline dark:text-blue-400" href="/volunteer-signup" target="_blank" rel="noopener">/volunteer-signup</a>.
				Page 1 is a welcome, page 2 collects the details that create the volunteer, and page 3 is a questionnaire you design.
			</p>
			<p class="hint">In text, leave a blank line between paragraphs, start a line with “- ” for a bullet, and use **bold** or *italic*.</p>
		</div>
		<div class="flex gap-2">
			<Button color="blue" disabled={busy} onclick={save}>{busy ? 'Saving…' : 'Save'}</Button>
			<Button outline color="dark" disabled={busy} onclick={reset}>Restore built-in wording</Button>
		</div>
	</div>

	<details class="rounded-lg border border-gray-200 p-4 dark:border-gray-700" open>
		<summary class="{h} cursor-pointer">Heading and page 1: welcome</summary>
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
		<summary class="{h} cursor-pointer">Page 2: their details (creates the volunteer)</summary>
		<p class="hint mt-2">Name, email, phone, address and availability are always asked. These are the parts you can change.</p>
		<div class="mt-3 grid grid-cols-1 gap-3">
			<div><Label for="dt">Page title</Label><Input id="dt" bind:value={c.detailsTitle} /></div>
			<div><Label for="di">Text at the top (optional)</Label><Textarea id="di" rows={3} bind:value={c.detailsIntro} /></div>
			<label class="check-label"><Checkbox bind:checked={c.phoneRequired} />Phone number is required</label>

			<div class="space-y-2 rounded-md bg-gray-50 p-3 dark:bg-gray-900">
				<div class={h}>Languages spoken</div>
				<div><Label for="ll">Question</Label><Textarea id="ll" rows={3} bind:value={c.languagesLabel} /></div>
				<div><Label for="lc">Choices (one per line). “Other” is always offered.</Label><Textarea id="lc" rows={Math.max(3, lines(c.languageChoices).length + 1)} bind:value={c.languageChoices} /></div>
				<label class="check-label"><Checkbox bind:checked={c.languagesRequired} />Required</label>
			</div>

			<div class="space-y-2 rounded-md bg-gray-50 p-3 dark:bg-gray-900">
				<div class={h}>Roles</div>
				<div><Label for="rl">Question</Label><Textarea id="rl" rows={3} bind:value={c.rolesLabel} /></div>
				<div><Label for="rh">Smaller text (optional)</Label><Input id="rh" bind:value={c.rolesHelp} /></div>
				<p class="hint">The checkboxes are the volunteer roles from the Volunteer roles tab.</p>
			</div>

			<div class="space-y-2 rounded-md bg-gray-50 p-3 dark:bg-gray-900">
				<div class={h}>Availability</div>
				<div><Label for="al">Question</Label><Textarea id="al" rows={2} bind:value={c.availabilityLabel} /></div>
				<div><Label for="ah">Smaller text (optional)</Label><Input id="ah" bind:value={c.availabilityHelp} /></div>
			</div>
		</div>
	</details>

	<details class="rounded-lg border border-gray-200 p-4 dark:border-gray-700" open>
		<summary class="{h} cursor-pointer">Page 3: questionnaire ({c.questions.length} {c.questions.length === 1 ? 'item' : 'items'})</summary>
		<p class="hint mt-2">Answers are saved with the application and shown to volunteer managers. They can't be edited there. Leave the list empty to skip this page.</p>
		<div class="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
			<div><Label for="qt">Page title</Label><Input id="qt" bind:value={c.questionsTitle} /></div>
			<div class="md:col-span-2"><Label for="qi">Text at the top (optional)</Label><Textarea id="qi" rows={3} bind:value={c.questionsIntro} /></div>
		</div>

		<div class="mt-4 space-y-4">
			{#each c.questions as q, i (q.id)}
				<div class="space-y-2 rounded-md bg-gray-50 p-3 dark:bg-gray-900">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<div class={h}>Item {i + 1}</div>
						<div class="flex gap-1">
							<Button size="xs" outline color="dark" disabled={i === 0} aria-label="Move up" onclick={() => move(i, -1)}>↑</Button>
							<Button size="xs" outline color="dark" disabled={i === c.questions.length - 1} aria-label="Move down" onclick={() => move(i, 1)}>↓</Button>
							<Button size="xs" outline color="red" onclick={() => remove(i)}>Delete</Button>
						</div>
					</div>
					<div class="grid grid-cols-1 gap-3 md:grid-cols-2">
						<div>
							<Label for="ty{q.id}">Type</Label>
							<select id="ty{q.id}" class={sel} bind:value={q.type}>
								{#each QUESTION_TYPES as t (t.value)}<option value={t.value}>{t.name}</option>{/each}
							</select>
						</div>
						{#if q.type !== 'statement'}
							<div class="flex items-end"><label class="check-label"><Checkbox bind:checked={q.required} />Required</label></div>
						{/if}
					</div>
					<div><Label for="ql{q.id}">{q.type === 'statement' ? 'Text' : 'Question'}</Label><Textarea id="ql{q.id}" rows={q.label.length > 300 ? 12 : 3} bind:value={q.label} /></div>
					{#if q.type !== 'statement'}
						<div><Label for="qh{q.id}">Smaller text under the question (optional)</Label><Input id="qh{q.id}" bind:value={q.help} /></div>
					{/if}
					{#if q.type === 'single' || q.type === 'multi'}
						<div>
							<Label for="qc{q.id}">Choices (one per line)</Label>
							<Textarea id="qc{q.id}" rows={Math.max(3, lines(q.choices).length + 1)} bind:value={q.choices} />
						</div>
						<label class="check-label"><Checkbox bind:checked={q.allowOther} />Offer an “Other” choice with a box to type in</label>
					{/if}
				</div>
			{/each}
			<Button size="sm" outline color="blue" onclick={addQuestion}>Add a question</Button>
		</div>
	</details>

	<details class="rounded-lg border border-gray-200 p-4 dark:border-gray-700">
		<summary class="{h} cursor-pointer">Buttons and thank-you message</summary>
		<div class="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
			<div><Label for="nb">Next button</Label><Input id="nb" bind:value={c.nextButton} /></div>
			<div><Label for="bb">Back button</Label><Input id="bb" bind:value={c.backButton} /></div>
			<div><Label for="sub">Submit button</Label><Input id="sub" bind:value={c.submitButton} /></div>
			<div class="md:col-span-2"><Label for="tt">Thank-you heading</Label><Input id="tt" bind:value={c.thanksTitle} /></div>
			<div class="md:col-span-2"><Label for="tb">Thank-you message</Label><Textarea id="tb" rows={4} bind:value={c.thanks} /></div>
		</div>
	</details>

	<div class="flex gap-2">
		<Button color="blue" disabled={busy} onclick={save}>{busy ? 'Saving…' : 'Save'}</Button>
	</div>
</div>
