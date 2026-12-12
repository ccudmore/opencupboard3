<script lang="ts">
	import { Button, Checkbox, Label, Modal, Textarea } from 'flowbite-svelte';
	import { toast } from 'svelte-sonner';
	import { callAction } from '#lib/client/callAction.ts';

	// Approve and Decline for someone who applied on the sign-up page. They call the actions of the page they are on,
	// and both pages that use this (the queue and a volunteer's own page) have the same two actions.
	let {
		id,
		name,
		email,
		account,
		emailEnabled,
		disabled = false,
		onapproved,
		ondeclined
	}: {
		id: string;
		name: string;
		email: string;
		/** What an existing login with this email means: null when there is none */
		account: 'volunteer' | 'inactive' | 'user' | null;
		emailEnabled: boolean;
		disabled?: boolean;
		onapproved: () => void | Promise<void>;
		ondeclined: () => void | Promise<void>;
	} = $props();

	let busy = $state('');
	let approving = $state(false);
	let declining = $state(false);
	let sendInvite = $state(true);
	let reason = $state('');

	async function approve() {
		busy = 'a';
		const r = await callAction('approve', { volunteerId: id, sendInvite: String(sendInvite && emailEnabled && account === null) });
		busy = '';
		approving = false;
		if (!r.ok) return void toast(r.message);
		toast(
			r.data.invite === 'sent'
				? `${name} approved. An email was sent to ${email} to set up their sign-in.`
				: r.data.invite === 'failed'
					? `${name} approved, but the email could not be sent: ${r.data.inviteMessage}`
					: `${name} approved.`
		);
		await onapproved();
	}

	async function decline() {
		busy = 'r';
		const r = await callAction('reject', { volunteerId: id, reason: reason.trim() });
		busy = '';
		declining = false;
		reason = '';
		if (!r.ok) return void toast(r.message);
		toast('Application declined');
		await ondeclined();
	}
</script>

<Button size="sm" color="blue" disabled={disabled || !!busy} onclick={() => { sendInvite = true; approving = true; }}>Approve</Button>
<Button size="sm" outline color="dark" disabled={disabled || !!busy} onclick={() => { reason = ''; declining = true; }}>Decline</Button>

<Modal title="Approve this volunteer?" bind:open={approving} size="sm">
	<p><strong>{name}</strong> becomes an active volunteer with a login for <strong>{email}</strong>.</p>
	{#if account === null}
		<div class="mt-3">
			{#if emailEnabled}
				<label class="flex items-center gap-2 text-gray-900 dark:text-white"><Checkbox bind:checked={sendInvite} />Email them an invitation to set up their sign-in</label>
			{:else}
				<p class="hint">Email isn't set up, so no invitation is sent. You can send one later from the volunteer's page.</p>
			{/if}
		</div>
	{/if}
	<div class="mt-4 flex gap-2">
		<Button color="blue" disabled={!!busy} onclick={approve}>{busy === 'a' ? 'Approving…' : 'Approve'}</Button>
		<Button outline color="dark" onclick={() => (approving = false)}>Cancel</Button>
	</div>
</Modal>

<Modal title="Decline this application?" bind:open={declining} size="sm">
	<p>Decline the application from <strong>{name}</strong>? It is archived, not deleted, and they are not told.</p>
	<div class="mt-3">
		<Label for="reject-reason">Reason (optional)</Label>
		<Textarea id="reject-reason" rows={3} maxlength={500} placeholder="For your records only." bind:value={reason} />
	</div>
	<div class="mt-4 flex gap-2">
		<Button color="red" disabled={!!busy} onclick={decline}>{busy === 'r' ? 'Declining…' : 'Decline application'}</Button>
		<Button outline color="dark" onclick={() => (declining = false)}>Cancel</Button>
	</div>
</Modal>
