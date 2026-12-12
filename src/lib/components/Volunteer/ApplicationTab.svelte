<script lang="ts">
	import { Alert, Label, Textarea } from 'flowbite-svelte';
	import FieldError from '#lib/components/FieldError.svelte';

	// What the person said on the sign-up page. Their email (on the Contact tab) and "about themselves" can be corrected before approving;
	// the other answers are a record of what they chose.
	let { form, errors, answers, existingAccount }: {
		form: any;
		errors: any;
		answers: { key: string; label: string; answer: string }[];
		existingAccount: 'volunteer' | 'inactive' | 'user' | null;
	} = $props();
</script>

<section class="tab-section">
	<h2 class="section-title">Application</h2>
	<p class="mb-4 hint">Check and correct anything here, then Save. Approve when you are happy: that creates their login.</p>
	{#if existingAccount === 'volunteer'}
		<Alert color="yellow" class="mb-3">Someone with this email is already a volunteer. Check before approving.</Alert>
	{:else if existingAccount === 'inactive'}
		<Alert color="yellow" class="mb-3">An account with this email exists but is switched off. Switch it on in Admin &gt; Users before approving.</Alert>
	{:else if existingAccount === 'user'}
		<Alert color="blue" class="mb-3">This email already has a login. Approving makes that login a volunteer instead of creating a new one.</Alert>
	{/if}
	<div class="grid grid-cols-1 gap-4">
		<div class="min-w-0">
			<Label for="applicationNote">About themselves</Label>
			<Textarea id="applicationNote" rows={5} maxlength={3000} bind:value={$form.applicationNote} />
			<FieldError messages={$errors.applicationNote} />
		</div>
	</div>

	{#if answers.length}
		<h3 class="mt-5 mb-2 font-semibold text-gray-900 dark:text-white">Their other answers</h3>
		<dl class="space-y-3">
			{#each answers as a (a.key)}
				<div>
					<dt class="hint">{a.label}</dt>
					<dd class="wrap-break-word text-gray-900 dark:text-white">{a.answer}</dd>
				</div>
			{/each}
		</dl>
	{/if}
</section>
