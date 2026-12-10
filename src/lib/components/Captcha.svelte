<script lang="ts">
	import { onMount } from 'svelte';

	// The "I am not a robot" box (Cloudflare Turnstile) on the public sign-up pages. It is only shown when the
	// site has Turnstile keys; otherwise nothing is drawn and `token` stays empty. The form sends `token`
	// along and calls reload() after a failed try, because each token works once.
	let {
		token = $bindable(''),
		language = 'auto'
	}: {
		token?: string;
		/** Language of the box ("auto" follows the browser) */
		language?: string;
	} = $props();

	type TurnstileApi = {
		render: (el: HTMLElement, options: Record<string, unknown>) => string;
		reset: (widgetId?: string) => void;
		remove: (widgetId?: string) => void;
	};
	const api = () => (window as unknown as { turnstile?: TurnstileApi }).turnstile;

	let box: HTMLElement | undefined = $state();
	let widgetId: string | undefined;
	let siteKey = $state('');
	let scriptLoading: Promise<void> | undefined;

	function loadScript() {
		scriptLoading ??= new Promise<void>((resolve, reject) => {
			if (api()) return resolve();
			const s = document.createElement('script');
			s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
			s.async = true;
			s.onload = () => resolve();
			s.onerror = () => {
				scriptLoading = undefined;
				reject(new Error('Could not load the check'));
			};
			document.head.appendChild(s);
		});
		return scriptLoading;
	}

	function drawBox() {
		const t = api();
		if (!t || !box) return;
		if (widgetId !== undefined) return t.reset(widgetId);
		widgetId = t.render(box, {
			sitekey: siteKey,
			language,
			callback: (value: string) => (token = value),
			'expired-callback': () => (token = ''),
			'error-callback': () => (token = '')
		});
	}

	/** Starts the check over (a fresh box). Does nothing when the site has no check. */
	export async function reload() {
		token = '';
		try {
			if (siteKey) return drawBox();
			const r = await fetch('/captcha', { cache: 'no-store' });
			if (!r.ok) return;
			const body: { mode: string; siteKey?: string } = await r.json();
			if (body.mode !== 'turnstile' || !body.siteKey) return;
			siteKey = body.siteKey;
			await loadScript();
			setTimeout(drawBox, 0); // once the container exists
		} catch {
			// the box could not load: the server turns the visitor away, who can try again
		}
	}

	onMount(() => {
		void reload();
		return () => {
			if (widgetId !== undefined) api()?.remove(widgetId);
		};
	});
</script>

{#if siteKey}
	<div bind:this={box}></div>
{/if}
