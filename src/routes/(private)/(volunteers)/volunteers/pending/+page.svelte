<script lang="ts">
	import { Alert, Badge, Button, Checkbox, Label, Modal, Textarea } from 'flowbite-svelte';
	import { toast } from 'svelte-sonner';
	import { refreshAll } from '$app/navigation';
	import { callAction } from '#lib/client/callAction.ts';
	import PageBreadcrumb from '#lib/components/PageBreadcrumb.svelte';
	import { PERIODS, WEEKDAYS, slotKey } from '#lib/formschemas/volunteer.ts';

	let { data } = $props();

	let busy = $state('');
	const whenFmt = $derived(new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short', timeZone: data.timeZone }));

	// Approving can send the new volunteer an email to set up their sign-in
	let approveTarget = $state<{ id: string; name: string; email: string; account: string | null } | null>(null);
	let sendInvite = $state(true);

	async function approve() {
		const target = approveTarget;
		if (!target) return;
		busy = `a${target.id}`;
		const r = await callAction('approve', { volunteerId: target.id, sendInvite: String(sendInvite && data.emailEnabled && target.account === null) });
		busy = '';
		approveTarget = null;
		await refreshAll();
		if (!r.ok) return void toast(r.message);
		toast(
			r.data.invite === 'sent'
				? `${target.name} approved. An email was sent to ${target.email} to set up their sign-in.`
				: r.data.invite === 'failed'
					? `${target.name} approved, but the email could not be sent: ${r.data.inviteMessage}`
					: `${target.name} approved.`
		);
	}

	let rejectTarget = $state<{ id: string; name: string } | null>(null);
	let rejectReason = $state('');

	async function reject() {
		const target = rejectTarget;
		if (!target) return;
		busy = `r${target.id}`;
		const r = await callAction('reject', { volunteerId: target.id, reason: rejectReason.trim() });
		busy = '';
		rejectTarget = null;
		rejectReason = '';
		await refreshAll();
		toast(r.ok ? 'Application declined' : r.message);
	}

	const periodsOn = (slots: string[], day: string) => PERIODS.filter((p) => slots.includes(slotKey(day as never, p)));
	const daysSummary = (slots: string[]) =>
		WEEKDAYS.map((d) => ({ day: d, periods: periodsOn(slots, d) })).filter((x) => x.periods.length);
</script>

<PageBreadcrumb items={[{ label: 'Volunteers', href: '/volunteers' }, { label: 'Pending applications' }]} bar />

<div class="page-content space-y-3">
	<h2 class="section-title">Volunteer applications ({data.applicants.length})</h2>
	<p class="hint">People who applied on the volunteer sign-up page. They have no login until you approve them.</p>
	{#if data.applicants.length === 0}
		<p class="muted">No applications are waiting.</p>
	{/if}

	{#each data.applicants as a (a.id)}
		<div class="rounded-lg bg-white p-4 shadow-md dark:bg-gray-800">
			<div class="flex flex-wrap items-start justify-between gap-3">
				<div class="min-w-0 space-y-1">
					<div class="font-semibold text-gray-900 dark:text-white">{a.name}</div>
					<div class="hint">{[a.email, a.phone].filter(Boolean).join(' · ')}</div>
					{#if a.address}<div class="text-gray-900 dark:text-white">{a.address}</div>{/if}
					{#if a.skills.length}
						<div class="flex flex-wrap items-center gap-1 pt-1">
							<span class="hint">Interested in:</span>
							{#each a.skills as s (s)}<Badge color="blue">{s}</Badge>{/each}
						</div>
					{/if}
					{#if a.availability.slots.length || a.availability.notes}
						<div class="text-sm text-gray-900 dark:text-white">
							<span class="hint">Available:</span>
							{#each daysSummary(a.availability.slots) as d, i (d.day)}{i ? '; ' : ' '}{d.day.slice(0, 3)} {d.periods.map((p) => p.toLowerCase()).join(', ')}{/each}
							{#if a.availability.notes}<div class="wrap-break-word text-gray-700 dark:text-gray-300">{a.availability.notes}</div>{/if}
						</div>
					{/if}
					{#if a.note}<div class="wrap-break-word text-sm text-gray-700 dark:text-gray-300">{a.note}</div>{/if}
					<div class="hint">Applied {whenFmt.format(new Date(a.appliedAt))}</div>
					{#if a.account === 'volunteer'}
						<Alert color="yellow" class="mt-2">Someone with this email is already a volunteer. Check before approving.</Alert>
					{:else if a.account === 'inactive'}
						<Alert color="yellow" class="mt-2">An account with this email exists but is switched off. Switch it on in Admin &gt; Users before approving.</Alert>
					{:else if a.account === 'user'}
						<Alert color="blue" class="mt-2">This email already has a login. Approving makes that login a volunteer instead of creating a new one.</Alert>
					{/if}
				</div>
				<div class="flex gap-2">
					<Button size="sm" color="blue" disabled={!!busy} onclick={() => { sendInvite = true; approveTarget = { id: a.id, name: a.name, email: a.email, account: a.account }; }}>Approve</Button>
					<Button size="sm" outline color="dark" disabled={!!busy} onclick={() => { rejectReason = ''; rejectTarget = { id: a.id, name: a.name }; }}>Decline</Button>
				</div>
			</div>
		</div>
	{/each}
</div>

<Modal title="Approve this volunteer?" open={approveTarget !== null} onclose={() => (approveTarget = null)} size="sm">
	<p><strong>{approveTarget?.name}</strong> becomes an active volunteer with a login for <strong>{approveTarget?.email}</strong>.</p>
	{#if approveTarget?.account === null}
		<div class="mt-3">
			{#if data.emailEnabled}
				<label class="flex items-center gap-2 text-gray-900 dark:text-white"><Checkbox bind:checked={sendInvite} />Email them an invitation to set up their sign-in</label>
			{:else}
				<p class="hint">Email isn't set up, so no invitation is sent. You can send one later from the volunteer's page.</p>
			{/if}
		</div>
	{/if}
	<div class="mt-4 flex gap-2">
		<Button color="blue" disabled={!!busy} onclick={approve}>{busy.startsWith('a') ? 'Approving…' : 'Approve'}</Button>
		<Button outline color="dark" onclick={() => (approveTarget = null)}>Cancel</Button>
	</div>
</Modal>

<Modal title="Decline this application?" open={rejectTarget !== null} onclose={() => (rejectTarget = null)} size="sm">
	<p>Decline the application from <strong>{rejectTarget?.name}</strong>? It is archived, not deleted, and they are not told.</p>
	<div class="mt-3">
		<Label for="reject-reason">Reason (optional)</Label>
		<Textarea id="reject-reason" rows={3} maxlength={500} placeholder="For your records only." bind:value={rejectReason} />
	</div>
	<div class="mt-4 flex gap-2">
		<Button color="red" disabled={!!busy} onclick={reject}>{busy.startsWith('r') ? 'Declining…' : 'Decline application'}</Button>
		<Button outline color="dark" onclick={() => (rejectTarget = null)}>Cancel</Button>
	</div>
</Modal>
