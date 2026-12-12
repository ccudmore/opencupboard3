<script lang="ts">
	import { Alert, Badge, Button } from 'flowbite-svelte';
	import { refreshAll } from '$app/navigation';
	import ApplicantButtons from '#lib/components/Volunteer/ApplicantButtons.svelte';
	import PageBreadcrumb from '#lib/components/PageBreadcrumb.svelte';
	import { PERIODS, WEEKDAYS, slotKey } from '#lib/formschemas/volunteer.ts';

	let { data } = $props();

	const whenFmt = $derived(new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short', timeZone: data.timeZone }));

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
					{#if a.languages.length}
						<div class="flex flex-wrap items-center gap-1">
							<span class="hint">Languages:</span>
							{#each a.languages as l (l)}<Badge color="green">{l}</Badge>{/each}
						</div>
					{/if}
					{#if a.note}<div class="wrap-break-word text-sm text-gray-700 dark:text-gray-300">{a.note}</div>{/if}
					{#if a.answers.length}
						<details class="text-sm">
							<summary class="cursor-pointer text-blue-700 dark:text-blue-400">Their other answers ({a.answers.length})</summary>
							<dl class="mt-2 space-y-2">
								{#each a.answers as x, i (i)}
									<div><dt class="hint">{x.label}</dt><dd class="wrap-break-word text-gray-900 dark:text-white">{x.answer}</dd></div>
								{/each}
							</dl>
						</details>
					{/if}
					{#if !a.email}<Alert color="yellow" class="mt-2">No email address. Edit the application to add one before approving.</Alert>{/if}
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
					<Button size="sm" outline color="blue" href="/volunteers/{a.id}">Edit</Button>
					<ApplicantButtons id={a.id} name={a.name} email={a.email} account={a.account} emailEnabled={data.emailEnabled} disabled={!a.email} onapproved={refreshAll} ondeclined={refreshAll} />
				</div>
			</div>
		</div>
	{/each}
</div>
