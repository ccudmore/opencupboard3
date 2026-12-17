<script lang="ts">
	import { Alert, Input, Textarea } from 'flowbite-svelte';
	import { DEFAULT_CITY } from '$app/env/public';
	import { callAction } from '#lib/client/callAction.ts';
	import Logo from '#lib/Logo.svelte';
	import Captcha from '#lib/components/Captcha.svelte';
	import RichText from '#lib/components/RichText.svelte';
	import { PERIODS, WEEKDAYS, slotKey } from '#lib/formschemas/volunteer.ts';
	import { plainText, type Question } from '#lib/volunteerSignupContent.ts';

	let { data } = $props();
	const content = $derived(data.content);

	// 0 is the welcome page, 1 the details, 2 the questionnaire (left out when it has no questions)
	let step = $state(0);
	const lastStep = $derived(content.questions.length ? 2 : 1);
	let f = $state({ firstName: '', lastName: '', email: '', phone1: '', street: '', city: DEFAULT_CITY ?? '', postalCode: '', availabilityNotes: '', website: '' });
	let answers = $state<Record<string, string | string[]>>({});
	let other = $state<Record<string, string>>({});
	let skills = $state<string[]>([]);
	let languages = $state<string[]>([]);
	let languagesOther = $state('');
	let slots = $state<string[]>([]);
	let captchaToken = $state('');
	let captcha: ReturnType<typeof Captcha> | undefined = $state();
	let busy = $state(false);
	let error = $state('');
	let done = $state(false);
	let top: HTMLElement | undefined = $state();

	const OTHER = '__other__';
	const ignoreEnter = (e: KeyboardEvent) => e.key === 'Enter' && e.preventDefault();

	// The questions that have something to answer are numbered
	const number = (q: Question) => content.questions.filter((x) => x.type !== 'statement').findIndex((x) => x.id === q.id) + 1;
	const picked = (id: string) => (Array.isArray(answers[id]) ? (answers[id] as string[]) : []);
	const single = (id: string) => (typeof answers[id] === 'string' ? (answers[id] as string) : '');

	function toggle(list: string[], value: string, on: boolean) {
		return on ? [...list.filter((s) => s !== value), value] : list.filter((s) => s !== value);
	}

	/** The first problem with a page of answers, or an empty text */
	function problem(p: number): string {
		const need = (what: string) => `Please answer: ${plainText(what).slice(0, 80)}`;
		if (p === 1) {
			if (!f.firstName.trim() || !f.lastName.trim()) return need('Name');
			if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return 'Enter a valid email address';
			if (content.phoneRequired && !f.phone1.trim()) return need('Phone number');
			if (content.languagesRequired && languages.length === 0) return need(content.languagesLabel);
			if (languages.includes(OTHER) && !languagesOther.trim()) return need(content.languagesLabel);
		} else {
			for (const q of content.questions) {
				if (q.type === 'statement') continue;
				if (q.type === 'multi') {
					if (q.required && picked(q.id).length === 0) return need(q.label);
					if (picked(q.id).includes(OTHER) && !(other[q.id] ?? '').trim()) return need(q.label);
				} else if (q.type === 'single') {
					const a = single(q.id);
					if (q.required && !a) return need(q.label);
					if (a === OTHER && !(other[q.id] ?? '').trim()) return need(q.label);
				} else if (q.required && !single(q.id).trim()) return need(q.label);
			}
		}
		return '';
	}

	function go(to: number) {
		step = to;
		error = '';
		top?.scrollIntoView({ block: 'start' });
	}

	function next() {
		const p = problem(step);
		if (p) {
			error = p;
			return;
		}
		go(step + 1);
	}

	async function submit() {
		for (let p = 1; p <= lastStep; p++) {
			const msg = problem(p);
			if (msg) {
				go(p);
				error = msg;
				return;
			}
		}
		error = '';
		busy = true;
		const payload = {
			firstName: f.firstName,
			lastName: f.lastName,
			email: f.email,
			phone1: f.phone1,
			street: f.street,
			city: f.city,
			postalCode: f.postalCode,
			skills,
			languages,
			languagesOther,
			answers,
			other,
			availability: { slots, notes: f.availabilityNotes }
		};
		const body = new FormData();
		body.set('payload', JSON.stringify(payload));
		body.set('website', f.website);
		body.set('captchaToken', captchaToken);
		const r = await callAction('apply', body);
		busy = false;
		if (!r.ok) {
			error = r.message;
			void captcha?.reload(); // each question works once
			return;
		}
		done = true;
		top?.scrollIntoView({ block: 'start' });
	}

	const box = 'rounded-md bg-white p-3 shadow-sm dark:bg-gray-800';
	const btn = 'rounded-md px-5 py-2.5 text-sm font-semibold focus:ring-4 focus:outline-none disabled:opacity-60';
	const primary = `${btn} bg-blue-700 text-white hover:bg-blue-800 focus:ring-blue-300`;
	const secondary = `${btn} border border-blue-700 bg-white text-blue-700 hover:bg-blue-50 dark:bg-transparent dark:text-blue-300`;
	const mail = $derived(content.contactEmail.trim());
</script>

<svelte:head><title>{content.formTitle || 'Volunteer application'} – {data.organization}</title></svelte:head>

<div class="min-h-screen bg-slate-100 pb-12 dark:bg-gray-900" bind:this={top}>
	<header class="bg-blue-700 text-white">
		<div class="mx-auto max-w-2xl space-y-3 px-4 py-6 sm:px-6">
			<div class="inline-block rounded-md bg-white/95 px-3 py-2"><Logo class="h-12 w-auto" /></div>
			<h1 class="text-2xl font-semibold text-white!">{content.formTitle}</h1>
			{#if content.contactText || mail}
				<p class="text-sm">
					{content.contactText}
					{#if mail}<a class="underline" href="mailto:{mail}">{mail}</a>{/if}
				</p>
			{/if}
		</div>
	</header>

	<main class="mx-auto max-w-2xl space-y-6 px-4 pt-6 sm:px-6">
		{#if done}
			<Alert color="green">
				<div class="font-semibold">{content.thanksTitle}</div>
				<p class="mt-1">{content.thanks}</p>
			</Alert>
		{:else if step === 0}
			<section class="space-y-4">
				<h2 class="text-2xl font-bold text-blue-700 dark:text-blue-300">{content.introTitle}</h2>
				<RichText text={content.intro} class="text-gray-900 dark:text-gray-100" />
				<button type="button" class="{primary} w-full" onclick={() => go(1)}>{content.startButton}</button>
			</section>
		{:else}
			<p class="text-sm text-gray-700 dark:text-gray-300"><span class="text-red-700">*</span> Required · Page {step} of {lastStep}</p>
			{#if error}<Alert color="red" role="alert">{error}</Alert>{/if}

			{#if step === 1}
				<h2 class="text-xl font-medium text-blue-700 dark:text-blue-300">{content.detailsTitle}</h2>
				{#if content.detailsIntro}<RichText text={content.detailsIntro} class="text-gray-900 dark:text-gray-100" />{/if}

				<div class="space-y-6 text-gray-900 dark:text-gray-100">
					<div class="space-y-2">
						<div class="text-lg">Name <span class="text-red-700" aria-label="required">*</span></div>
						<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
							<Input aria-label="First name" placeholder="First name" autocomplete="given-name" bind:value={f.firstName} onkeydown={ignoreEnter} />
							<Input aria-label="Last name" placeholder="Last name" autocomplete="family-name" bind:value={f.lastName} onkeydown={ignoreEnter} />
						</div>
					</div>
					<div class="space-y-2">
						<div class="text-lg">Email address <span class="text-red-700" aria-label="required">*</span></div>
						<Input type="email" aria-label="Email address" autocomplete="email" bind:value={f.email} onkeydown={ignoreEnter} />
					</div>
					<div class="space-y-2">
						<div class="text-lg">Phone number {#if content.phoneRequired}<span class="text-red-700" aria-label="required">*</span>{/if}</div>
						<Input type="tel" aria-label="Phone number" autocomplete="tel" bind:value={f.phone1} onkeydown={ignoreEnter} />
					</div>
					<div class="space-y-2">
						<div class="text-lg">Home address (optional)</div>
						<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
							<div class="sm:col-span-2"><Input aria-label="Street address" placeholder="Street address" autocomplete="address-line1" bind:value={f.street} onkeydown={ignoreEnter} /></div>
							<Input aria-label="City" placeholder="City" autocomplete="address-level2" bind:value={f.city} onkeydown={ignoreEnter} />
							<Input aria-label="Postal code" placeholder="Postal code" autocomplete="postal-code" bind:value={f.postalCode} onkeydown={ignoreEnter} />
						</div>
					</div>

					{#if content.languageChoices.length}
						<fieldset class="space-y-2">
							<legend class="text-lg"><RichText text={content.languagesLabel} class="inline" />{#if content.languagesRequired} <span class="text-red-700" aria-label="required">*</span>{/if}</legend>
							{#each content.languageChoices as c (c)}
								<label class="flex items-start gap-3">
									<input class="mt-1 h-5 w-5 shrink-0" type="checkbox" checked={languages.includes(c)} onchange={(e) => (languages = toggle(languages, c, e.currentTarget.checked))} />
									<span>{c}</span>
								</label>
							{/each}
							<div class="flex items-center gap-3">
								<input class="h-5 w-5 shrink-0" type="checkbox" aria-label="Other language" checked={languages.includes(OTHER)} onchange={(e) => (languages = toggle(languages, OTHER, e.currentTarget.checked))} />
								<Input aria-label="Other languages" placeholder="Other (separate with commas)" bind:value={languagesOther} onfocus={() => !languages.includes(OTHER) && (languages = [...languages, OTHER])} onkeydown={ignoreEnter} />
							</div>
						</fieldset>
					{/if}

					{#if data.skillRoles.length}
						<fieldset class="space-y-2">
							<legend class="text-lg"><RichText text={content.rolesLabel} class="inline" /></legend>
							{#if content.rolesHelp}<p class="font-semibold text-gray-600 dark:text-gray-300">{content.rolesHelp}</p>{/if}
							{#each data.skillRoles as role (role)}
								<label class="flex items-start gap-3">
									<input class="mt-1 h-5 w-5 shrink-0" type="checkbox" checked={skills.includes(role)} onchange={(e) => (skills = toggle(skills, role, e.currentTarget.checked))} />
									<span>{role}</span>
								</label>
							{/each}
						</fieldset>
					{/if}

					<fieldset class="space-y-2">
						<legend class="text-lg"><RichText text={content.availabilityLabel} class="inline" /></legend>
						{#if content.availabilityHelp}<p class="font-semibold text-gray-600 dark:text-gray-300">{content.availabilityHelp}</p>{/if}
						<div class="{box} overflow-x-auto">
							<table class="w-full text-center">
								<thead>
									<tr>
										<td class="p-0"></td>
										{#each PERIODS as period (period)}<th scope="col" class="font-medium">{period}</th>{/each}
									</tr>
								</thead>
								<tbody>
									{#each WEEKDAYS as day (day)}
										<tr class="border-t border-gray-200 dark:border-gray-700">
											<th scope="row" class="py-1.5 text-left font-medium">{day}</th>
											{#each PERIODS as period (period)}
												<td><input class="h-5 w-5" type="checkbox" aria-label="{day} {period.toLowerCase()}" checked={slots.includes(slotKey(day, period))} onchange={(e) => (slots = toggle(slots, slotKey(day, period), e.currentTarget.checked))} /></td>
											{/each}
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
						<Textarea rows={2} maxlength={1000} aria-label="Anything about your availability" placeholder="Anything about your availability? (optional)" bind:value={f.availabilityNotes} />
					</fieldset>
				</div>
			{:else}
				<h2 class="text-xl font-medium text-blue-700 dark:text-blue-300">{content.questionsTitle}</h2>
				{#if content.questionsIntro}<RichText text={content.questionsIntro} class="text-gray-900 dark:text-gray-100" />{/if}

				<div class="space-y-8">
					{#each content.questions as q (q.id)}
						<div class="space-y-3">
							<div class="flex gap-3 text-gray-900 dark:text-gray-100">
								{#if q.type !== 'statement'}<span class="w-6 shrink-0 text-right text-lg">{number(q)}.</span>{/if}
								<div class="min-w-0 flex-1">
									<RichText text={q.label} class="text-lg" />
									{#if q.required}<span class="text-red-700" aria-label="required">*</span>{/if}
									{#if q.help}<p class="mt-1 font-semibold text-gray-600 dark:text-gray-300">{q.help}</p>{/if}
								</div>
							</div>

							{#if q.type === 'single'}
								<div class="space-y-2">
									{#each q.choices as c (c)}
										<label class="flex items-start gap-3 text-gray-900 dark:text-gray-100">
											<input class="mt-1 h-5 w-5 shrink-0" type="radio" name={q.id} value={c} checked={single(q.id) === c} onchange={() => (answers[q.id] = c)} />
											<span>{c}</span>
										</label>
									{/each}
									{#if q.allowOther}
										<div class="flex items-center gap-3">
											<input class="h-5 w-5 shrink-0" type="radio" name={q.id} aria-label="Other" checked={single(q.id) === OTHER} onchange={() => (answers[q.id] = OTHER)} />
											<Input aria-label="Other" placeholder="Other" bind:value={other[q.id]} onfocus={() => (answers[q.id] = OTHER)} onkeydown={ignoreEnter} />
										</div>
									{/if}
								</div>
							{:else if q.type === 'multi'}
								<div class="space-y-2">
									{#each q.choices as c (c)}
										<label class="flex items-start gap-3 text-gray-900 dark:text-gray-100">
											<input class="mt-1 h-5 w-5 shrink-0" type="checkbox" checked={picked(q.id).includes(c)} onchange={(e) => (answers[q.id] = toggle(picked(q.id), c, e.currentTarget.checked))} />
											<span>{c}</span>
										</label>
									{/each}
									{#if q.allowOther}
										<div class="flex items-center gap-3">
											<input class="h-5 w-5 shrink-0" type="checkbox" aria-label="Other" checked={picked(q.id).includes(OTHER)} onchange={(e) => (answers[q.id] = toggle(picked(q.id), OTHER, e.currentTarget.checked))} />
											<Input aria-label="Other" placeholder="Other" bind:value={other[q.id]} onfocus={() => !picked(q.id).includes(OTHER) && (answers[q.id] = [...picked(q.id), OTHER])} onkeydown={ignoreEnter} />
										</div>
									{/if}
								</div>
							{:else if q.type === 'short'}
								<Input aria-label={plainText(q.label)} placeholder="Enter your answer" value={single(q.id)} oninput={(e) => (answers[q.id] = (e.target as HTMLInputElement).value)} onkeydown={ignoreEnter} />
							{:else if q.type === 'long'}
								<Textarea rows={4} maxlength={3000} aria-label={plainText(q.label)} placeholder="Enter your answer" value={single(q.id)} oninput={(e) => (answers[q.id] = (e.target as HTMLTextAreaElement).value)} />
							{/if}
						</div>
					{/each}
				</div>
			{/if}

			{#if step === lastStep}
				<Captcha bind:this={captcha} bind:token={captchaToken} />
				<!-- only a bot fills this in -->
				<div class="absolute left-[-9999px]" aria-hidden="true"><label>Website<input tabindex="-1" autocomplete="off" bind:value={f.website} /></label></div>
			{/if}

			<div class="flex gap-3">
				<button type="button" class={secondary} onclick={() => go(step - 1)}>{content.backButton}</button>
				{#if step < lastStep}
					<button type="button" class="{primary} flex-1" onclick={next}>{content.nextButton}</button>
				{:else}
					<button type="button" class="{primary} flex-1" disabled={busy} onclick={submit}>{busy ? 'Sending…' : content.submitButton}</button>
				{/if}
			</div>
		{/if}
	</main>
</div>
