<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import { Badge, Button, Checkbox, Input, Modal } from 'flowbite-svelte';
	import { callAction } from '#lib/client/callAction.ts';

	let { data } = $props();

	type Role = (typeof data.roles)[number];

	// ---------- roles
	let newRole = $state('');
	let renaming = $state<Role | null>(null);
	let renameTo = $state('');
	let roleError = $state('');
	let roleToDelete = $state<Role | null>(null);

	async function addRole() {
		roleError = '';
		const result = await callAction('createRole', { name: newRole });
		if (!result.ok) {
			roleError = result.message;
			return;
		}
		newRole = '';
		toast('Role added');
		await refreshAll();
	}

	async function renameRole() {
		if (!renaming) return;
		roleError = '';
		const result = await callAction('renameRole', { roleId: renaming.id, name: renameTo });
		if (!result.ok) {
			roleError = result.message;
			return;
		}
		renaming = null;
		toast('Role renamed');
		await refreshAll();
	}

	async function deleteRole() {
		if (!roleToDelete) return;
		const result = await callAction('deleteRole', { roleId: roleToDelete.id });
		roleToDelete = null;
		if (!result.ok) {
			toast.error(result.message);
			return;
		}
		toast('Role deleted');
		await refreshAll();
	}

	async function setSelfSelectable(role: Role, value: boolean) {
		const result = await callAction('setRoleSelfSelectable', { roleId: role.id, selfSelectable: String(value) });
		if (!result.ok) toast.error(result.message);
		else toast(value ? `Volunteers can choose ${role.name} when they sign up` : `${role.name} is now internal only`);
		await refreshAll();
	}

	const roleUse = (r: Role) => r.assignments + r.needs + r.skills;
</script>

<h2 class="section-title p-4">Volunteer roles</h2>
<p class="hint px-4 pb-3">Roles volunteers can fill at events. Choose which roles each kind of event offers on the Event categories tab. Tick "Volunteers can choose" for the roles people may pick themselves on the sign-up form; the others are internal and only volunteer administrators can give them.</p>
<div class="px-4 pb-3">
	<div class="flex gap-2">
		<Input class="max-w-xs" placeholder="New role name" maxlength={60} autocomplete="off" bind:value={newRole} onkeydown={(e) => (e.key === 'Enter' ? (e.preventDefault(), addRole()) : null)} />
		<Button outline color="dark" disabled={!newRole.trim()} onclick={addRole}>Add role</Button>
	</div>
	{#if roleError}<p class="error-text mt-2" role="alert">{roleError}</p>{/if}
</div>
<ul class="divide-y divide-gray-200 dark:divide-gray-700">
	{#each data.roles as r (r.id)}
		<li class="flex flex-wrap items-center gap-3 px-4 py-2">
			{#if renaming?.id === r.id}
				<Input class="max-w-xs" maxlength={60} bind:value={renameTo} onkeydown={(e) => (e.key === 'Enter' ? (e.preventDefault(), renameRole()) : null)} />
				<Button size="xs" outline color="dark" onclick={renameRole}>Save</Button>
				<Button size="xs" outline color="dark" onclick={() => (renaming = null)}>Cancel</Button>
			{:else}
				<span class="font-medium text-gray-900 dark:text-white">{r.name}</span>
				{#if !r.selfSelectable}<Badge color="gray">Internal only</Badge>{/if}
				<span class="hint">{r.categories} categor{r.categories === 1 ? 'y' : 'ies'}, {roleUse(r)} in use</span>
				<div class="ml-auto flex items-center gap-3">
					<Checkbox checked={r.selfSelectable} onchange={(e) => setSelfSelectable(r, e.currentTarget.checked)}>Volunteers can choose</Checkbox>
					<Button size="xs" outline color="dark" onclick={() => ((renaming = r), (renameTo = r.name), (roleError = ''))}>Rename</Button>
					<Button size="xs" outline color="red" disabled={roleUse(r) > 0} title={roleUse(r) > 0 ? 'In use' : ''} onclick={() => (roleToDelete = r)}>Delete</Button>
				</div>
			{/if}
		</li>
	{/each}
</ul>

<Modal title="Delete role" open={!!roleToDelete} onclose={() => (roleToDelete = null)} size="xs" autoclose={false}>
	<p>Delete <strong>{roleToDelete?.name}</strong>? This can't be undone.</p>
	<div class="mt-4 flex gap-2">
		<Button color="red" onclick={deleteRole}>Delete role</Button>
		<Button outline color="dark" onclick={() => (roleToDelete = null)}>Cancel</Button>
	</div>
</Modal>
