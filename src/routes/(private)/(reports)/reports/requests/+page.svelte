<script lang="ts">
	import { Button, Input, Label, Select, Badge } from 'flowbite-svelte';
	import PageBreadcrumb from '#lib/components/PageBreadcrumb.svelte';
	import { datedRequestLabels } from '#lib/labels.ts';

	let { data } = $props();

	const typeChoices = $derived(data.allTypes.map((t: string) => ({ value: t, name: t })));
	const statusChoices = [
		{ value: 'ALL', name: 'All' },
		{ value: 'ACTIVE', name: datedRequestLabels.ACTIVE },
		{ value: 'CLOSED', name: datedRequestLabels.CLOSED }
	];
</script>

<div class="p-4">
	<PageBreadcrumb items={[{ label: 'Reports', href: '/reports' }, { label: 'Requests' }]} />
	<h1 class="mt-4 mb-1 text-2xl font-semibold text-gray-900 dark:text-white">Requests</h1>
	<p class="mb-4 text-sm text-gray-600 dark:text-gray-400">
		Dated requests made by households, by the date they were entered. Prayer requests show only the
		initials of the household's primary members.
	</p>

	<!-- any change runs the report again -->
	<form
		method="GET"
		class="mb-6 max-w-4xl print:hidden"
		onchange={(e) => e.currentTarget.requestSubmit()}
	>
		<input type="hidden" name="f" value="1" />
		<div class="flex flex-wrap items-end gap-4">
			<div class="min-w-56">
				<Label for="type" class="mb-2">Request type</Label>
				<Select id="type" name="type" items={typeChoices} placeholder="Choose a request type" value={data.type} />
			</div>
			<div>
				<Label for="status" class="mb-2">Status</Label>
				<Select id="status" name="status" items={statusChoices} value={data.status} />
			</div>
			<div>
				<Label for="from" class="mb-2">From</Label>
				<Input id="from" name="from" type="date" value={data.from} />
			</div>
			<div>
				<Label for="to" class="mb-2">To</Label>
				<Input id="to" name="to" type="date" value={data.to} />
			</div>
			<Button type="button" outline color="dark" onclick={() => window.print()}>Print</Button>
		</div>
	</form>

	{#if data.type}
		<p class="mb-2 text-sm text-gray-600 dark:text-gray-400">
			{data.rows.length}{data.truncated ? '+' : ''}
			{data.rows.length === 1 ? 'request' : 'requests'}
			{#if data.truncated}
				— only the most recent {data.max} are shown. Narrow the dates to see the rest.
			{/if}
		</p>
	{/if}

	{#if !data.type}
		<p class="text-gray-600 dark:text-gray-400">Choose a request type to see its requests.</p>
	{:else if data.rows.length === 0}
		<p class="text-gray-600 dark:text-gray-400">No requests match these choices.</p>
	{:else}
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm text-gray-700 dark:text-gray-300">
				<thead class="bg-gray-50 text-xs text-gray-700 uppercase dark:bg-gray-700 dark:text-gray-300">
					<tr>
						<th class="px-3 py-2">Primary members</th>
						<th class="px-3 py-2">Date</th>
						<th class="px-3 py-2">Type</th>
						<th class="px-3 py-2">Status</th>
						<th class="px-3 py-2">Request</th>
					</tr>
				</thead>
				<tbody>
					{#each data.rows as r (r.id)}
						<tr class="border-b border-gray-200 align-top dark:border-gray-700">
							<td class="px-3 py-2 font-medium whitespace-nowrap text-gray-900 dark:text-white">
								{#if !r.who}
									<span class="text-gray-400">—</span>
								{:else if r.householdId}
									<a class="hover:underline" href={`/households/${r.householdId}`}>{r.who}</a>
								{:else}
									{r.who}
								{/if}
							</td>
							<td class="px-3 py-2 whitespace-nowrap">{r.date}</td>
							<td class="px-3 py-2">{r.type}</td>
							<td class="px-3 py-2">
								{#if r.status}
									<Badge color={r.status === 'ACTIVE' ? 'green' : 'gray'}>{datedRequestLabels[r.status]}</Badge>
								{/if}
							</td>
							<td class="px-3 py-2 whitespace-pre-wrap">{r.text}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>
