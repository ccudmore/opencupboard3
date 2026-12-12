<script lang="ts">
	import { Alert, Input, Textarea } from 'flowbite-svelte';
	import { DEFAULT_CITY } from '$app/env/public';
	import { callAction } from '#lib/client/callAction.ts';
	import Logo from '#lib/Logo.svelte';
	import Captcha from '#lib/components/Captcha.svelte';
	import RichText from '#lib/components/RichText.svelte';
	import { PERIODS, WEEKDAYS, slotKey } from '#lib/formschemas/volunteer.ts';
	import { QUESTIONS, plainText, type QuestionKey, type QuestionMeta } from '#lib/volunteerSignupContent.ts';

	let { data } = $props();
	const content = $derived(data.content);

	// 0 is the welcome page; 1 to 4 are the pages of questions
	let step = $state(0);
	let f = $state({ firstName: '', lastName: '', email: '', phone1: '', street: '', city: DEFAULT_CITY ?? '', postalCode: '', about: '', availabilityNotes: '', website: '' });
	let answers = $state<Record<string, string>>({});
	let other = $state<Record<string, string>>({});
	let skills = $state<string[]>([]);
	let languages = $state<string[]>([]);
	let slots = $state<string[]>([]);
	let captchaToken = $state('');
	let captcha: ReturnType<typeof Captcha> | undefined = $state();
	let busy = $state(false);
	let error = $state('');
	let done = $state(false);
	let top: HTMLElement | undefined = $state();

	const OTHER = '__other__';
	const ignoreEnter = (e: KeyboardEvent) => e.key === 'Enter' && e.preventDefault();

	// Which questions are shown, in order, so they can be numbered like the paper form
	const shown = $derived(
		QUESTIONS.filter((m) => !(m.kind === 'roles' && data.skillRoles.length === 0 && !content.questions.shifts.allowOther))
	);
	const number = (key: QuestionKey) => shown.findIndex((m) => m.key === key) + 1;
	const onPage = (p: number) => shown.filter((m) => m.page === p - 1);
	const required = (m: QuestionMeta) => m.alwaysRequired || content.questions[m.key].required;

	function toggle(list: string[], value: string, on: boolean) {
		return on ? [...list.filter((s) => s !== value), value] : list.filter((s) => s !== value);
	}

	/** The first problem with a page of answers, or an empty text */
	function problem(p: number): string {
		const need = (m: QuestionMeta) => `Please answer: ${plainText(content.questions[m.key].label).slice(0, 80)}`;
		for (const m of onPage(p)) {
			const r = required(m);
			if (m.key === 'name' && (!f.firstName.trim() || !f.lastName.trim())) return need(m);
			if (m.key === 'email' && !/^\S+@\S+\.\S+$/.test(f.email.trim())) return 'Enter a valid email address';
			if (m.key === 'phone' && r && !f.phone1.trim()) return need(m);
			if (m.key === 'about' && r && !f.about.trim()) return need(m);
			if (m.kind === 'single') {
				const a = answers[m.key] ?? '';
				if (r && !a) return need(m);
				if (a === OTHER && !(other[m.key] ?? '').trim()) return need(m);
			}
			if (m.key === 'languages') {
				if (r && languages.length === 0) return need(m);
				if (languages.includes(OTHER) && !(other.languages ?? '').trim()) return need(m);
			}
			if ((m.key === 'interview' || m.key === 'extra') && r && !(answers[m.key] ?? '').trim()) return need(m);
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
		for (let p = 1; p <= 4; p++) {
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
			about: f.about,
			skills,
			languages,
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
			<p class="text-sm text-gray-700 dark:text-gray-300"><span class="text-red-700">*</span> Required · Page {step} of 4</p>
			{#if error}<Alert color="red" role="alert">{error}</Alert>{/if}

			<h2 class="text-xl font-medium text-blue-700 dark:text-blue-300">{content.pages[step - 1]}</h2>

			{#snippet heading(m: QuestionMeta)}
				{@const q = content.questions[m.key]}
				<div class="flex gap-3 text-gray-900 dark:text-gray-100">
					<span class="w-6 shrink-0 text-right text-lg">{number(m.key)}.</span>
					<div class="min-w-0 flex-1">
						<RichText text={q.label} class="text-lg" />
						{#if required(m)}<span class="text-red-700" aria-label="required">*</span>{/if}
						{#if q.help}<p class="mt-1 font-semibold text-gray-600 dark:text-gray-300">{q.help}</p>{/if}
					</div>
				</div>
			{/snippet}

			<div class="space-y-8">
				{#each onPage(step) as m (m.key)}
					{@const q = content.questions[m.key]}
					<div class="space-y-3">
						{@render heading(m)}

						{#if m.key === 'name'}
							<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
								<Input aria-label="First name" placeholder="First name" autocomplete="given-name" bind:value={f.firstName} onkeydown={ignoreEnter} />
								<Input aria-label="Last name" placeholder="Last name" autocomplete="family-name" bind:value={f.lastName} onkeydown={ignoreEnter} />
							</div>
						{:else if m.key === 'phone'}
							<Input type="tel" aria-label="Phone number" placeholder="Enter your answer" autocomplete="tel" bind:value={f.phone1} onkeydown={ignoreEnter} />
						{:else if m.key === 'email'}
							<Input type="email" aria-label="Email address" placeholder="Enter your answer" autocomplete="email" bind:value={f.email} onkeydown={ignoreEnter} />
						{:else if m.key === 'address'}
							<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
								<div class="sm:col-span-2"><Input aria-label="Street address" placeholder="Street address" autocomplete="address-line1" bind:value={f.street} onkeydown={ignoreEnter} /></div>
								<Input aria-label="City" placeholder="City" autocomplete="address-level2" bind:value={f.city} onkeydown={ignoreEnter} />
								<Input aria-label="Postal code" placeholder="Postal code" autocomplete="postal-code" bind:value={f.postalCode} onkeydown={ignoreEnter} />
							</div>
						{:else if m.key === 'about'}
							<Textarea rows={4} maxlength={3000} aria-label="About yourself" placeholder="Enter your answer" bind:value={f.about} />
						{:else if m.kind === 'single'}
							<div class="space-y-2">
								{#each q.choices as c (c)}
									<label class="flex items-start gap-3 text-gray-900 dark:text-gray-100">
										<input class="mt-1 h-5 w-5 shrink-0" type="radio" name={m.key} value={c} checked={answers[m.key] === c} onchange={() => (answers[m.key] = c)} />
										<span>{c}</span>
									</label>
								{/each}
								{#if q.allowOther}
									<div class="flex items-center gap-3">
										<input class="h-5 w-5 shrink-0" type="radio" name={m.key} aria-label="Other" checked={answers[m.key] === OTHER} onchange={() => (answers[m.key] = OTHER)} />
										<Input aria-label="Other" placeholder="Other" bind:value={other[m.key]} onfocus={() => (answers[m.key] = OTHER)} onkeydown={ignoreEnter} />
									</div>
								{/if}
							</div>
						{:else if m.key === 'shifts'}
							<div class="space-y-2">
								{#each data.skillRoles as role (role)}
									<label class="flex items-start gap-3 text-gray-900 dark:text-gray-100">
										<input class="mt-1 h-5 w-5 shrink-0" type="checkbox" checked={skills.includes(role)} onchange={(e) => (skills = toggle(skills, role, e.currentTarget.checked))} />
										<span>{role}</span>
									</label>
								{/each}
								{#if q.allowOther}
									<div class="flex items-center gap-3">
										<span class="inline-block w-5 shrink-0"></span>
										<Input aria-label="Other" placeholder="Other" bind:value={other.shifts} onkeydown={ignoreEnter} />
									</div>
								{/if}
							</div>
						{:else if m.key === 'languages'}
							<div class="space-y-2">
								{#each q.choices as c (c)}
									<label class="flex items-start gap-3 text-gray-900 dark:text-gray-100">
										<input class="mt-1 h-5 w-5 shrink-0" type="checkbox" checked={languages.includes(c)} onchange={(e) => (languages = toggle(languages, c, e.currentTarget.checked))} />
										<span>{c}</span>
									</label>
								{/each}
								{#if q.allowOther}
									<div class="flex items-center gap-3">
										<input class="h-5 w-5 shrink-0" type="checkbox" aria-label="Other language" checked={languages.includes(OTHER)} onchange={(e) => (languages = toggle(languages, OTHER, e.currentTarget.checked))} />
										<Input aria-label="Other languages" placeholder="Other (separate with commas)" bind:value={other.languages} onfocus={() => !languages.includes(OTHER) && (languages = [...languages, OTHER])} onkeydown={ignoreEnter} />
									</div>
								{/if}
							</div>
						{:else if m.key === 'availability'}
							<div class="{box} overflow-x-auto">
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
						{:else if m.key === 'interview' || m.key === 'extra'}
							<Textarea rows={3} maxlength={3000} aria-label={plainText(q.label)} placeholder="Enter your answer" bind:value={answers[m.key]} />
						{/if}
					</div>
				{/each}

				{#if step === 4}
					<Captcha bind:this={captcha} bind:token={captchaToken} />
					<!-- only a bot fills this in -->
					<div class="absolute left-[-9999px]" aria-hidden="true"><label>Website<input tabindex="-1" autocomplete="off" bind:value={f.website} /></label></div>
				{/if}
			</div>

			<div class="flex gap-3">
				<button type="button" class={secondary} onclick={() => go(step - 1)}>{content.backButton}</button>
				{#if step < 4}
					<button type="button" class="{primary} flex-1" onclick={next}>{content.nextButton}</button>
				{:else}
					<button type="button" class="{primary} flex-1" disabled={busy} onclick={submit}>{busy ? 'Sending…' : content.submitButton}</button>
				{/if}
			</div>
		{/if}
	</main>
</div>
