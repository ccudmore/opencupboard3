<script lang="ts">
	import PageBreadcrumb from '#lib/components/PageBreadcrumb.svelte';
	import { page } from '$app/state';
	
	import { UsersGroupSolid, AwardOutline, MapPinOutline, CalendarMonthOutline, UserHeadsetOutline, EditOutline, FileSearchOutline, ShieldOutline, } from 'flowbite-svelte-icons';

	let { children, data } = $props();

	// One tab per admin component. Add new ones here and under src/routes/(private)/(admin)/admin/.
	const tabs = [
		{ href: '/admin/users', label: 'Users', icon: UsersGroupSolid },
		{ href: '/admin/roles', label: 'Roles', icon: AwardOutline },
		{ href: '/admin/sites', label: 'Sites', icon: MapPinOutline },
		{ href: '/admin/event-categories', label: 'Event categories', icon: CalendarMonthOutline },
		{ href: '/admin/volunteer-roles', label: 'Volunteer roles', icon: UserHeadsetOutline },
		{ href: '/admin/volunteer-signup', label: 'Volunteer sign-up', icon: EditOutline, FileSearchOutline },
		{ href: '/admin/audit', label: 'Audit', icon: ShieldOutline, permission: 'view-audit' },
	];

	// every tab needs the admin permission, except where one is named
	const visibleTabs = $derived(tabs.filter((t) => data.permissions.includes((t as { permission?: string }).permission ?? 'admin')));

	const isActive = (href: string) => page.url.pathname === href || page.url.pathname.startsWith(href + '/');
</script>

<svelte:head>
	<title>Admin</title>
</svelte:head>

<PageBreadcrumb items={[{ label: 'Admin', href: '/admin' }]} bar />

<div class="page-content">
	<div class="rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
		<!-- Tabs: scroll sideways on narrow screens instead of wrapping -->
		<nav aria-label="Admin sections" class="flex flex-nowrap overflow-x-auto border-b border-gray-200 px-1 dark:border-gray-700">
			{#each visibleTabs as tab (tab.href)}
				{@const Icon = tab.icon}
				<a
					href={tab.href}
					aria-current={isActive(tab.href) ? 'page' : undefined}
					class="-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium whitespace-nowrap
						{isActive(tab.href)
						? 'border-primary-600 text-primary-600 dark:border-primary-400 dark:text-primary-400'
						: 'border-transparent text-gray-600 hover:border-gray-300 hover:text-gray-900 dark:text-gray-300 dark:hover:border-gray-500 dark:hover:text-white'}"
				>
					<Icon size="md" />{tab.label}
				</a>
			{/each}
		</nav>

		<div class="min-w-0">
			{@render children()}
		</div>
	</div>
</div>
