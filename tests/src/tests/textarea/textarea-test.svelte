<script lang="ts">
	import { Label, Textarea } from "bits-ui";

	let {
		value = $bindable(""),
		useChild = false,
		onInputEvent,
		onChangeEvent,
		...restProps
	}: Textarea.RootProps & {
		useChild?: boolean;
		onInputEvent?: (val: string) => void;
		onChangeEvent?: (val: string) => void;
	} = $props();
</script>

<main>
	<Label.Root for="test-textarea">Release summary</Label.Root>
	{#if useChild}
		<Textarea.Root id="test-textarea" bind:value {...restProps}>
			{#snippet child({ props })}
				<textarea
					{...props}
					data-testid="textarea"
					data-custom-child=""
					oninput={(e) => {
						(props.oninput as ((ev: Event) => void) | undefined)?.(e);
						onInputEvent?.(e.currentTarget.value);
					}}
					onchange={(e) => onChangeEvent?.(e.currentTarget.value)}></textarea>
			{/snippet}
		</Textarea.Root>
	{:else}
		<Textarea.Root
			id="test-textarea"
			data-testid="textarea"
			bind:value
			oninput={(e) => onInputEvent?.(e.currentTarget.value)}
			onchange={(e) => onChangeEvent?.(e.currentTarget.value)}
			{...restProps}
		/>
	{/if}
	<button
		type="button"
		data-testid="set-binding"
		onclick={() => {
			value = "updated-binding";
		}}
	>
		Set
	</button>
	<div data-testid="value">{value}</div>
</main>
