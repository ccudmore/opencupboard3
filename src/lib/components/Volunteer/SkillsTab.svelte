<script lang="ts">
	import { Label, Tags } from 'flowbite-svelte';
	let { form, roles }: { form: any; roles: string[] } = $props();

	// every role that is offered, plus any skill the volunteer already has that is no longer offered
	const allRoles = $derived([...new Set([...roles, ...$form.skills])].sort((a, b) => a.localeCompare(b)));

	function toggleSkill(skill: string, on: boolean) {
		const skills: string[] = $form.skills.filter((x: string) => x !== skill);
		if (on) skills.push(skill);
		$form.skills = allRoles.filter((r) => skills.includes(r));
	}
</script>

<section class="tab-section">
	<h2 class="section-title mb-1">Skills</h2>
	<p class="mb-4 hint">A volunteer can only sign up for shift spots in roles they have the skill for.</p>
	<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
		{#each allRoles as skill (skill)}
			<label class="check-label">
				<input type="checkbox" checked={$form.skills.includes(skill)} onchange={(e) => toggleSkill(skill, (e.currentTarget as HTMLInputElement).checked)} />
				{skill}
			</label>
		{/each}
	</div>
</section>

<section class="tab-section">
	<h2 class="section-title mb-1">Languages spoken</h2>
	<p class="mb-3 hint">Languages they are comfortable talking in with guests.</p>
	<Label for="languages" class="sr-only">Languages spoken</Label>
	<Tags id="languages" class="bg-gray-50 text-gray-900 border-gray-300 dark:bg-gray-700 dark:text-white dark:border-gray-600 dark:[&_button]:text-gray-200 dark:[&_ul]:bg-gray-700"
		classes={{ tag: 'dark:bg-gray-600 dark:text-gray-200 dark:border-gray-500', span: 'dark:text-gray-200' }}
		bind:value={$form.languages} showAvailableTags={true} showHelper availableTags={['English', 'French', 'Arabic', 'Spanish']} unique placeholder="Add language(s)" />
</section>
