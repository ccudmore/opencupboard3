<script lang="ts">
	import { Badge, Button, Input, Label, Select } from 'flowbite-svelte';
	import { page as pageState } from '$app/state';

	let { data } = $props();

	const fmt = $derived(new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'medium', timeZone: data.timeZone }));

	const areaChoices = $derived([{ value: '', name: 'All areas' }, ...data.areas]);
	const actionChoices = $derived([{ value: '', name: 'Any activity' }, ...data.actions.map((a: string) => ({ value: a, name: a }))]);
	const outcomeChoices = [
		{ value: '', name: 'Any result' },
		{ value: 'success', name: 'Succeeded' },
		{ value: 'failure', name: 'Failed' },
		{ value: 'denied', name: 'Refused' }
	];

	const color = (o: string) => (o === 'success' ? 'green' : o === 'failure' ? 'red' : 'yellow');
	const outcomeName = (o: string) => (o === 'success' ? 'Succeeded' : o === 'failure' ? 'Failed' : 'Refused');

	/** The same search on another page of results */
	function pageHref(n: number) {
		const p = new URLSearchParams(pageState.url.search);
		p.set('f', '1');
		p.set('page', String(n));
		return `?${p}`;
	}

	const first = $derived(data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1);
	const last = $derived(Math.min(data.total, data.page * data.pageSize));
</script>

<div class="space-y-4 p-4 sm:p-6">
	<div>
		<h2 class="section-title">Audit log</h2>
		<p class="hint">A record of key and sensitive operations: who did what, and when. Records can't be changed or deleted here. Times are shown in {data.timeZone}.</p>
	</div>

	<form method="GET" class="print:hidden" onchange={(e) => e.currentTarget.requestSubmit()}>
		<input type="hidden" name="f" value="1" />
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
			<div><Label for="from" class="mb-2">From</Label><Input id="from" name="from" type="date" value={data.filters.from} /></div>
			<div><Label for="to" class="mb-2">To</Label><Input id="to" name="to" type="date" value={data.filters.to} /></div>
			<div><Label for="user" class="mb-2">Person</Label><Input id="user" name="user" placeholder="Name or email" value={data.filters.user} /></div>
			<div><Label for="q" class="mb-2">Search</Label><Input id="q" name="q" placeholder="Words in the description, name, IP…" value={data.filters.q} /></div>
			<div><Label for="area" class="mb-2">Area</Label><Select id="area" name="area" items={areaChoices} value={data.filters.area} /></div>
			<div><Label for="action" class="mb-2">Activity</Label><Select id="action" name="action" items={actionChoices} value={data.filters.action} /></div>
			<div><Label for="outcome" class="mb-2">Result</Label><Select id="outcome" name="outcome" items={outcomeChoices} value={data.filters.outcome} /></div>
			<div class="flex items-end gap-2">
				<Button type="submit" color="blue">Search</Button>
				<Button href="/admin/audit" outline color="dark">Reset</Button>
			</div>
		</div>
	</form>

	<p class="text-sm text-gray-600 dark:text-gray-400" role="status">
		{#if data.total === 0}No records match these choices.{:else}Showing {first}–{last} of {data.total}.{/if}
	</p>

	{#if data.rows.length}
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm text-gray-700 dark:text-gray-300">
				<thead class="bg-gray-50 text-xs text-gray-700 uppercase dark:bg-gray-700 dark:text-gray-300">
					<tr>
						<th class="px-3 py-2">When</th>
						<th class="px-3 py-2">Person</th>
						<th class="px-3 py-2">Activity</th>
						<th class="px-3 py-2">What happened</th>
					</tr>
				</thead>
				<tbody>
					{#each data.rows as r (r.id)}
						<tr class="border-b border-gray-200 align-top dark:border-gray-700">
							<td class="px-3 py-2 whitespace-nowrap">{fmt.format(new Date(r.at))}</td>
							<td class="px-3 py-2">
								<div class="font-medium text-gray-900 dark:text-white">{r.actorName ?? 'Not signed in'}</div>
								{#if r.actorEmail}<div class="hint wrap-break-word">{r.actorEmail}</div>{/if}
							</td>
							<td class="px-3 py-2">
								<div class="whitespace-nowrap">{r.action}</div>
								{#if r.outcome !== 'success'}<Badge color={color(r.outcome)}>{outcomeName(r.outcome)}</Badge>{/if}
							</td>
							<td class="px-3 py-2">
								<div class="wrap-break-word text-gray-900 dark:text-white">{r.summary}</div>
								<details class="mt-1">
									<summary class="cursor-pointer text-xs text-blue-700 dark:text-blue-400">Details</summary>
									<dl class="mt-2 grid grid-cols-[max-content_1fr] gap-x-3 gap-y-1 text-xs">
										{#if r.entityType}<dt class="hint">Item</dt><dd class="wrap-break-word">{r.entityType}{r.entityLabel ? `: ${r.entityLabel}` : ''}{r.entityId ? ` (${r.entityId})` : ''}</dd>{/if}
										{#if r.actorId}<dt class="hint">User ID</dt><dd class="wrap-break-word">{r.actorId}</dd>{/if}
										{#if r.ip}<dt class="hint">IP address</dt><dd>{r.ip}</dd>{/if}
										{#if r.userAgent}<dt class="hint">Browser</dt><dd class="wrap-break-word">{r.userAgent}</dd>{/if}
										<dt class="hint">Record ID</dt><dd class="wrap-break-word">{r.id}</dd>
									</dl>
									{#if r.details}<pre class="mt-2 overflow-x-auto rounded bg-gray-50 p-2 text-xs dark:bg-gray-900">{r.details}</pre>{/if}
								</details>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		{#if data.pageCount > 1}
			<nav class="flex items-center gap-3 text-sm print:hidden" aria-label="Pages">
				{#if data.page > 1}<a class="text-blue-700 hover:underline dark:text-blue-400" href={pageHref(data.page - 1)}>‹ Newer</a>{/if}
				<span class="text-gray-600 dark:text-gray-400">Page {data.page} of {data.pageCount}</span>
				{#if data.page < data.pageCount}<a class="text-blue-700 hover:underline dark:text-blue-400" href={pageHref(data.page + 1)}>Older ›</a>{/if}
			</nav>
		{/if}
	{/if}
</div>
