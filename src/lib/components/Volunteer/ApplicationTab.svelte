<script lang="ts">
	import { Alert } from 'flowbite-svelte';

	// What the person said on the sign-up page. The questionnaire answers are a record and can't be edited;
	// their details (email, name, languages, roles, availability) are edited on the other tabs until they are approved.
	let { pending, answers, legacyNote, existingAccount }: {
		pending: boolean;
		answers: { key: string; label: string; answer: string }[];
		legacyNote: string;
		existingAccount: 'volunteer' | 'inactive' | 'user' | null;
	} = $props();
</script>

<section class="tab-section">
	<h2 class="section-title">Application</h2>
	{#if pending}
		<p class="mb-4 hint">Check their details on the Contact, Skills and Availability tabs and correct anything, then Save. Approve when you are happy: that creates their login.</p>
		{#if existingAccount === 'volunteer'}
			<Alert color="yellow" class="mb-3">Someone with this email is already a volunteer. Check before approving.</Alert>
		{:else if existingAccount === 'inactive'}
			<Alert color="yellow" class="mb-3">An account with this email exists but is switched off. Switch it on in Admin &gt; Users before approving.</Alert>
		{:else if existingAccount === 'user'}
			<Alert color="blue" class="mb-3">This email already has a login. Approving makes that login a volunteer instead of creating a new one.</Alert>
		{/if}
	{:else}
		<p class="mb-4 hint">Their answers when they applied on the sign-up page.</p>
	{/if}

	{#if legacyNote}
		<div class="mb-3">
			<div class="hint">About themselves</div>
			<div class="wrap-break-word whitespace-pre-line text-gray-900 dark:text-white">{legacyNote}</div>
		</div>
	{/if}
	{#if answers.length}
		<dl class="space-y-3">
			{#each answers as a (a.key)}
				<div>
					<dt class="hint">{a.label}</dt>
					<dd class="wrap-break-word whitespace-pre-line text-gray-900 dark:text-white">{a.answer}</dd>
				</div>
			{/each}
		</dl>
	{:else if !legacyNote}
		<p class="muted">No answers were saved.</p>
	{/if}
</section>
