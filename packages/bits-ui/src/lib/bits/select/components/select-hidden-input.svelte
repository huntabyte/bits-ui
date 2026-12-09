<script lang="ts">
	import { boxWith } from "svelte-toolbelt";
	import { SelectHiddenInputState } from "../select.svelte.js";
	import type { HTMLInputAttributes } from "svelte/elements";
	import HiddenInput from "#lib/bits/utilities/hidden-input.svelte";

	let {
		value = $bindable(),
		autocomplete,
		validationOnly = false,
	}: { value?: string; validationOnly?: boolean } & Omit<HTMLInputAttributes, "value"> = $props();

	const hiddenInputState = SelectHiddenInputState.create({
		value: boxWith(() => value),
	});
</script>

{#if hiddenInputState.shouldRender}
	<HiddenInput
		{...hiddenInputState.props}
		bind:value
		{autocomplete}
		name={validationOnly ? undefined : hiddenInputState.props.name}
	/>
{/if}
