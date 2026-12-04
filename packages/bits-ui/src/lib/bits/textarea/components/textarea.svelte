<script lang="ts">
	import { boxWith, mergeProps } from "svelte-toolbelt";
	import type { TextareaRootProps } from "../types.js";
	import { TextareaRootState } from "../textarea.svelte.js";
	import { createId } from "#lib/internal/create-id.js";
	import { noop } from "#lib/internal/noop.js";

	const uid = $props.id();

	let {
		child,
		id = createId(uid),
		ref = $bindable(null),
		value = $bindable(""),
		onValueChange = noop,
		disabled = false,
		readonly = false,
		required = false,
		placeholder,
		...restProps
	}: TextareaRootProps = $props();

	const rootState = TextareaRootState.create({
		id: boxWith(() => id),
		ref: boxWith(
			() => ref,
			(v) => (ref = v)
		),
		value: boxWith(
			() => value,
			(v) => {
				if (v === value) return;
				value = v;
				onValueChange(v);
			}
		),
		disabled: boxWith(() => Boolean(disabled)),
		readonly: boxWith(() => Boolean(readonly)),
		required: boxWith(() => Boolean(required)),
		placeholder: boxWith(() => placeholder ?? undefined),
	});

	const mergedProps = $derived(mergeProps(restProps, rootState.props));
</script>

{#if child}
	{@render child({ props: mergedProps })}
{:else}
	<textarea {...mergedProps}></textarea>
{/if}
