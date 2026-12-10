<script lang="ts">
	import PageBreadcrumb from '#lib/components/PageBreadcrumb.svelte';
	import { goto } from '$app/navigation';
	import { Section } from 'flowbite-svelte-blocks';
	import { Badge, Button, Search, Select, Table, TableBody, TableBodyCell, TableBodyRow, TableHead, TableHeadCell } from 'flowbite-svelte';
	import { PlusOutline } from 'flowbite-svelte-icons';
	import SearchPagination from '#lib/components/SearchPagination.svelte';

	let { data } = $props();

	let searchTerm = $state('');
	$effect(() => {
		searchTerm = data.q;
	});

	const statusItems = [
		{ value: 'active', name: 'Active' },
		{ value: 'archived', name: 'Archived' },
		{ value: 'all', name: 'All' }
	];

	function pageUrl(q: string, page: number, status: string = data.status) {
		const params = new URLSearchParams();
		if (q) params.set('q', q);
		if (status !== 'active') params.set('status', status);
		if (page > 1) params.set('page', String(page));
		return `?${params.toString()}`;
	}

	function go(page: number) {
		goto(pageUrl(data.q, page), { reset: false});
	}

	// Search as the person types, after a short pause
	$effect(() => {
		const term = searchTerm.trim();
		if (term === data.q) return;
		const timer = setTimeout(() => {
			goto(pageUrl(term, 1), { reset: false });
		}, 300);
		return () => clearTimeout(timer);
	});
</script>

<svelte:head>
	<title>Volunteers</title>
</svelte:head>

<PageBreadcrumb items={[{ label: 'Volunteers', href: '/volunteers' }]} bar />

<Section name="advancedTable" sectionClass="bg-gray-50 dark:bg-gray-900 p-3 sm:p-5">
	<div class="overflow-hidden bg-white shadow-md sm:rounded-lg dark:bg-gray-800">
		<div class="flex flex-col gap-3 p-4 md:flex-row md:items-center">
			<div class="w-full md:w-64">
				<Search bind:value={searchTerm} placeholder="Search" size="md" />
			</div>
			<div class="w-full md:w-40">
				<Select
					aria-label="Show"
					items={statusItems}
					value={data.status}
					onchange={(e) => goto(pageUrl(data.q, 1, (e.currentTarget as HTMLSelectElement).value), { reset: false })}
				/>
			</div>
			<div class="flex flex-wrap gap-2 md:ml-auto">
				<Button outline color="dark" class="shrink-0" onclick={() => goto('/volunteers/pending')}>Applications{#if data.pendingApplications} ({data.pendingApplications}){/if}</Button>
				<Button outline color="dark" class="shrink-0" onclick={() => goto('/volunteers/shifts')}>Shifts</Button>
				<Button outline color="dark" class="shrink-0" onclick={() => goto('/volunteers/new')}>
					<PlusOutline class="mr-2 h-3.5 w-3.5" />New Volunteer
				</Button>
			</div>
		</div>

		{#if data.volunteers.length === 0}
			<p class="px-4 pb-4 text-gray-500 dark:text-gray-400">No {data.status === 'all' ? '' : data.status} volunteers found.</p>
		{:else}
			<!-- Tablet and desktop: table -->
			<div class="hidden md:block">
				<Table hoverable={true}>
					<TableHead>
						<TableHeadCell scope="col">Name</TableHeadCell>
						<TableHeadCell scope="col">Phone</TableHeadCell>
						<TableHeadCell scope="col">Email</TableHeadCell>
						<TableHeadCell scope="col">City</TableHeadCell>
					</TableHead>
					<TableBody class="divide-y">
						{#each data.volunteers as v (v.id)}
							<TableBodyRow class="cursor-pointer" onclick={() => goto(`/volunteers/${v.id}`)}>
								<TableBodyCell>{v.lastName}, {v.firstName}{#if v.status === 'ARCHIVED'} <Badge color="yellow" class="ms-1">Archived</Badge>{/if}</TableBodyCell>
								<TableBodyCell>{v.phone1 ?? ''}</TableBodyCell>
								<TableBodyCell>{v.user?.email ?? v.applicantEmail ?? ''}</TableBodyCell>
								<TableBodyCell>{v.city ?? ''}</TableBodyCell>
							</TableBodyRow>
						{/each}
					</TableBody>
				</Table>
			</div>

			<!-- Phones: one tappable card per volunteer -->
			<ul class="divide-y divide-gray-200 md:hidden dark:divide-gray-700">
				{#each data.volunteers as v (v.id)}
					<li>
						<a href={`/volunteers/${v.id}`} class="block px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700">
							<div class="truncate font-semibold text-gray-900 dark:text-white">{v.firstName} {v.lastName}{#if v.status === 'ARCHIVED'} (archived){/if}</div>
							{#if v.phone1 || v.user?.email || v.applicantEmail}
								<div class="mt-0.5 truncate hint">
									{[v.phone1, v.user?.email ?? v.applicantEmail].filter(Boolean).join(' · ')}
								</div>
							{/if}
							{#if v.city}
								<div class="truncate hint">{v.city}</div>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		{/if}

		<div class="p-4">
			<SearchPagination page={data.page} pageSize={data.pageSize} total={data.total} onpage={go} />
		</div>
	</div>
</Section>
