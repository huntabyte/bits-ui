<script lang="ts">
	import type { ButtonRootProps } from "../types.js";
	import { registerBitAgent } from "#lib/internal/agent-hook.js";

	let {
		href,
		type,
		children,
		disabled = false,
		ref = $bindable(null),
		...restProps
	}: ButtonRootProps = $props();

	const agentOwner = {};
	registerBitAgent(agentOwner, {
		component: () => (href ? "link" : "button"),
		getElements: () => [ref],
		isDisabled: () => Boolean(disabled),
		getState: () => (href ? { href } : {}),
		actions: {
			press: () => {
				if (disabled) return;
				ref?.click();
			},
		},
	});
</script>

<svelte:element
	this={href ? "a" : "button"}
	data-button-root
	type={href ? undefined : type}
	href={href && !disabled ? href : undefined}
	disabled={href ? undefined : disabled}
	aria-disabled={href ? disabled : undefined}
	role={href && disabled ? "link" : undefined}
	tabindex={href && disabled ? -1 : 0}
	bind:this={ref}
	{...restProps}
>
	{@render children?.()}
</svelte:element>
