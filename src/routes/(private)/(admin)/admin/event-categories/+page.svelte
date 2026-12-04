<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import { Badge, Button, Checkbox, Drawer, Input, Label, Modal, Toggle } from 'flowbite-svelte';
	import { ArrowDownOutline, ArrowUpOutline, LockSolid, PlusOutline } from 'flowbite-svelte-icons';
	import { callAction } from '#lib/client/callAction.ts';

	let { data } = $props();

	const drawerClass = 'max-h-[90vh] overflow-y-auto bg-white p-1 text-gray-900 backdrop:bg-black/50 dark:bg-gray-800 dark:text-white';
	type Category = (typeof data.categories)[number];

	const roleName = (id: string) => data.roles.find((r) => r.id === id)?.name ?? '?';
	const ignoreEnter = (e: KeyboardEvent) => e.key === 'Enter' && e.preventDefault();

	// ---------- categories
	let open = $state(false);
	let editing = $state<Category | null>(null); // null means adding
	let f = $state({ name: '', color: '#2563eb', active: true, roleIds: [] as string[] });
	let error = $state('');
	let busy = $state(false);
	let confirmDelete = $state(false);

	function openNew() {
		editing = null;
		f = { name: '', color: '#2563eb', active: true, roleIds: [] };
		error = '';
		open = true;
	}

	function openEdit(c: Category) {
		editing = c;
		f = { name: c.name, color: c.color, active: c.active, roleIds: [...c.roleIds] };
		error = '';
		open = true;
	}

	function toggleRole(id: string, on: boolean) {
		f.roleIds = on ? [...f.roleIds, id] : f.roleIds.filter((r) => r !== id);
	}

	async function save() {
		busy = true;
		error = '';
		const fields = { name: f.name, color: f.color, active: String(f.active), roleIds: JSON.stringify(f.roleIds) };
		const result = await callAction(editing ? 'updateCategory' : 'createCategory', editing ? { categoryId: editing.id, ...fields } : fields);
		busy = false;
		if (!result.ok) {
			error = result.message;
			return;
		}
		const kept = result.data?.stillUsed ?? 0;
		toast(editing ? 'Category saved' : 'Category added');
		if (kept > 0) {
			toast.warning(`${kept} existing assignment(s) or staffing need(s) still use a role you removed. They keep working on those events; the role just isn't offered for new ones.`);
		}
		open = false;
		await refreshAll();
	}

	async function remove() {
		if (!editing) return;
		busy = true;
		const result = await callAction('deleteCategory', { categoryId: editing.id });
		busy = false;
		confirmDelete = false;
		if (!result.ok) {
			error = result.message;
			return;
		}
		toast('Category deleted');
		open = false;
		await refreshAll();
	}

	async function move(c: Category, direction: 'up' | 'down') {
		const result = await callAction('moveCategory', { categoryId: c.id, direction });
		if (!result.ok) toast.error(result.message);
		else await refreshAll();
	}

</script>

<div class="flex items-center p-4">
	<h2 class="section-title">Event categories</h2>
	<div class="ml-auto">
		<Button outline color="dark" onclick={openNew}><PlusOutline class="mr-2 h-3.5 w-3.5" />New category</Button>
	</div>
</div>
<p class="hint px-4 pb-3">
	Categories are the kinds of event on the calendar. Each offers its own volunteer roles. A category that has events can't be deleted; make it
	inactive to stop offering it for new events.
</p>

<ul class="divide-y divide-gray-200 dark:divide-gray-700">
	{#each data.categories as c, i (c.id)}
		<li class="flex items-center gap-3 px-4 py-3">
			<span class="h-5 w-5 shrink-0 rounded-full border border-gray-300" style="background:{c.color}"></span>
			<button type="button" class="min-w-0 flex-1 text-left" onclick={() => openEdit(c)}>
				<div class="flex flex-wrap items-center gap-2 font-semibold text-gray-900 dark:text-white">
					{c.name}
					{#if c.builtIn}<LockSolid class="h-3.5 w-3.5 text-gray-400" aria-label="Built in" />{/if}
					{#if !c.active}<Badge color="gray">Inactive</Badge>{/if}
					<span class="text-xs font-normal text-gray-500">{c.events} event{c.events === 1 ? '' : 's'}</span>
				</div>
				<div class="mt-1 flex flex-wrap gap-1">
					{#each c.roleIds as id (id)}
						<Badge color="blue">{roleName(id)}</Badge>
					{:else}
						<span class="hint">No volunteer roles</span>
					{/each}
				</div>
			</button>
			{#if !c.builtIn}
				<div class="flex gap-1">
					<Button size="xs" outline color="dark" aria-label="Move up" disabled={i === 0} onclick={() => move(c, 'up')}><ArrowUpOutline class="h-3.5 w-3.5" /></Button>
					<Button size="xs" outline color="dark" aria-label="Move down" disabled={i === data.categories.length - 1} onclick={() => move(c, 'down')}><ArrowDownOutline class="h-3.5 w-3.5" /></Button>
				</div>
			{/if}
		</li>
	{/each}
</ul>
<p class="hint px-4 pt-2">Service Date and Appointment are built in: you can change their volunteer roles, but not their name, colour or availability.</p>

<Drawer placement="bottom" bind:open class={drawerClass}>
	<div class="mx-auto w-full max-w-3xl min-w-0 space-y-5 px-4 pt-2 pb-8">
		<h3>{editing ? editing.name : 'New category'}</h3>

		<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
			<div class="min-w-0">
				<Label for="cat-name">Name</Label>
				<Input id="cat-name" autocomplete="off" maxlength={60} disabled={editing?.builtIn} bind:value={f.name} onkeydown={ignoreEnter} />
			</div>
			<div class="min-w-0">
				<Label for="cat-color">Colour</Label>
				<input id="cat-color" type="color" disabled={editing?.builtIn} class="h-10 w-20 cursor-pointer rounded border border-gray-300" bind:value={f.color} />
			</div>
		</div>

		{#if editing?.builtIn}
			<p class="hint">Built in: the name, colour and availability can't be changed. You can choose its volunteer roles.</p>
		{:else if editing}
			<Toggle bind:checked={f.active}>Offered for new events</Toggle>
		{/if}

		<div>
			<Label class="mb-2">Volunteer roles for this category</Label>
			<div class="grid grid-cols-2 gap-2 md:grid-cols-3">
				{#each data.roles as r (r.id)}
					<Checkbox checked={f.roleIds.includes(r.id)} onchange={(e) => toggleRole(r.id, e.currentTarget.checked)}>{r.name}</Checkbox>
				{/each}
			</div>
			<p class="hint mt-2">Removing a role keeps it on events that already use it. Add or rename roles on the Volunteer roles tab.</p>
		</div>

		{#if error}
			<p class="error-text" role="alert">{error}</p>
		{/if}

		<div class="flex flex-wrap gap-2">
			<Button type="button" outline color="dark" disabled={busy || !f.name.trim()} onclick={save}>
				{busy ? 'Saving…' : editing ? 'Save' : 'Add category'}
			</Button>
			<Button type="button" outline color="dark" onclick={() => (open = false)}>Close</Button>
			{#if editing && !editing.builtIn}
				<Button type="button" outline color="red" class="ml-auto" disabled={busy || editing.events > 0} onclick={() => (confirmDelete = true)}>Delete</Button>
			{/if}
		</div>
		{#if editing && editing.events > 0}
			<p class="hint">{editing.events} event(s) use this category, so it can't be deleted. Turn off "Offered for new events" instead.</p>
		{/if}
	</div>
</Drawer>

<Modal title="Delete category" bind:open={confirmDelete} size="xs" autoclose={false}>
	<p>Delete <strong>{editing?.name}</strong>? This can't be undone.</p>
	<div class="mt-4 flex gap-2">
		<Button color="red" disabled={busy} onclick={remove}>Delete category</Button>
		<Button outline color="dark" onclick={() => (confirmDelete = false)}>Cancel</Button>
	</div>
</Modal>
