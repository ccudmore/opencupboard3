<script lang="ts">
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
