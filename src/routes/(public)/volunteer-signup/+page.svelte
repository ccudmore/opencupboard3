<script lang="ts">
	import { Alert, Button, Checkbox, Input, Label, Textarea } from 'flowbite-svelte';
	import { DEFAULT_CITY } from '$app/env/public';
	import { callAction } from '#lib/client/callAction.ts';
	import Logo from '#lib/Logo.svelte';
	import Captcha from '#lib/components/Captcha.svelte';
	import { PERIODS, WEEKDAYS, slotKey } from '#lib/formschemas/volunteer.ts';

	let { data } = $props();

	let f = $state({
		firstName: '', lastName: '', email: '', phone1: '', street: '', city: DEFAULT_CITY ?? '', postalCode: '',
		availabilityNotes: '', note: '', website: ''
	});
	let skills = $state<string[]>([]);
	let slots = $state<string[]>([]);
	let captchaToken = $state('');
	let captcha: ReturnType<typeof Captcha> | undefined = $state();
	let busy = $state(false);
	let error = $state('');
	let done = $state(false);

	const ignoreEnter = (e: KeyboardEvent) => e.key === 'Enter' && e.preventDefault();

	function toggleSlot(key: string, on: boolean) {
		slots = on ? [...slots.filter((s) => s !== key), key] : slots.filter((s) => s !== key);
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		busy = true;
		const body = new FormData();
		for (const [k, v] of Object.entries(f)) body.set(k, v);
		for (const s of skills) body.append('skills', s);
		for (const s of slots) body.append('slots', s);
		body.set('captchaToken', captchaToken);
		const r = await callAction('apply', body);
		busy = false;
		if (!r.ok) {
			error = r.message;
			void captcha?.reload(); // each question works once
			return;
		}
		done = true;
	}
</script>

<svelte:head><title>Volunteer with us – {data.organization}</title></svelte:head>

<main class="mx-auto max-w-2xl space-y-6 p-4 sm:p-6">
	<div class="flex items-center gap-4">
		<Logo class="h-16 w-auto" />
		<div class="min-w-0">
			<h1>Volunteer with us</h1>
			<p class="muted">{data.organization}</p>
		</div>
	</div>

	{#if done}
		<Alert color="green">
			<div class="font-semibold">Thank you for offering to help.</div>
			<p class="mt-1">
				We have your application. Our volunteer coordinators will review it and contact you. Once you are approved, you will get an
				email to set up your sign-in.
			</p>
		</Alert>
	{:else}
		<p class="text-gray-700 dark:text-gray-300">
			Tell us a little about yourself. You don't need an account to apply: we will review your application and set one up for you
			if you are approved.
		</p>
		{#if error}<Alert color="red" role="alert">{error}</Alert>{/if}

		<form class="grid grid-cols-1 gap-4 sm:grid-cols-2" onsubmit={submit}>
			<div><Label for="fn" class="mb-2">First name</Label><Input id="fn" required autocomplete="given-name" bind:value={f.firstName} onkeydown={ignoreEnter} /></div>
			<div><Label for="ln" class="mb-2">Last name</Label><Input id="ln" required autocomplete="family-name" bind:value={f.lastName} onkeydown={ignoreEnter} /></div>
			<div><Label for="em" class="mb-2">Email address</Label><Input id="em" type="email" required autocomplete="email" bind:value={f.email} onkeydown={ignoreEnter} /></div>
			<div><Label for="ph" class="mb-2">Phone number</Label><Input id="ph" type="tel" autocomplete="tel" bind:value={f.phone1} onkeydown={ignoreEnter} /></div>
			<div class="sm:col-span-2"><Label for="st" class="mb-2">Street address (optional)</Label><Input id="st" autocomplete="address-line1" bind:value={f.street} onkeydown={ignoreEnter} /></div>
			<div><Label for="ci" class="mb-2">City</Label><Input id="ci" autocomplete="address-level2" bind:value={f.city} onkeydown={ignoreEnter} /></div>
			<div><Label for="pc" class="mb-2">Postal code</Label><Input id="pc" autocomplete="postal-code" bind:value={f.postalCode} onkeydown={ignoreEnter} /></div>

			{#if data.skillRoles.length}
				<fieldset class="sm:col-span-2">
					<legend class="mb-1 font-medium text-gray-900 dark:text-white">What would you like to help with?</legend>
					<p class="hint mb-2">Choose any that interest you.</p>
					<div class="flex flex-wrap gap-x-5 gap-y-2">
						{#each data.skillRoles as role (role)}
							<label class="check-label"><Checkbox bind:group={skills} value={role} />{role}</label>
						{/each}
					</div>
				</fieldset>
			{/if}

			<fieldset class="sm:col-span-2">
				<legend class="mb-1 font-medium text-gray-900 dark:text-white">When are you usually available?</legend>
				<p class="hint mb-2">Tick the times that usually work for you.</p>
				<div class="overflow-x-auto">
					<table class="w-full text-center text-gray-900 dark:text-gray-100">
						<thead>
							<tr>
								<td class="p-0"></td>
								{#each PERIODS as period (period)}<th scope="col" class="font-medium">{period}</th>{/each}
							</tr>
						</thead>
						<tbody>
							{#each WEEKDAYS as day (day)}
								<tr class="border-t border-gray-200 dark:border-gray-700">
									<th scope="row" class="py-1 text-left font-medium">{day}</th>
									{#each PERIODS as period (period)}
										<td>
											<input type="checkbox" aria-label="{day} {period.toLowerCase()}" checked={slots.includes(slotKey(day, period))} onchange={(e) => toggleSlot(slotKey(day, period), e.currentTarget.checked)} />
										</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				<div class="mt-3">
					<Label for="an" class="mb-2">Anything about your availability? (optional)</Label>
					<Textarea id="an" rows={2} maxlength={1000} bind:value={f.availabilityNotes} />
				</div>
			</fieldset>

			<div class="sm:col-span-2">
				<Label for="no" class="mb-2">Anything else we should know? (optional)</Label>
				<Textarea id="no" rows={3} maxlength={1000} bind:value={f.note} />
			</div>

			<div class="sm:col-span-2">
				<Captcha bind:this={captcha} bind:token={captchaToken} />
			</div>
			<!-- only a bot fills this in -->
			<div class="absolute left-[-9999px]" aria-hidden="true"><label>Website<input tabindex="-1" autocomplete="off" bind:value={f.website} /></label></div>

			<div class="sm:col-span-2"><Button type="submit" color="blue" disabled={busy}>{busy ? 'Sending…' : 'Send application'}</Button></div>
		</form>
	{/if}
</main>
