<script lang="ts">
	import { Input, Label } from "bits-ui";

	let {
		value = $bindable(""),
		useChild = false,
		onInputEvent,
		onChangeEvent,
		...restProps
	}: Input.RootProps & {
		useChild?: boolean;
		onInputEvent?: (val: string) => void;
		onChangeEvent?: (val: string) => void;
	} = $props();
</script>

<main>
	<Label.Root for="test-input">Username</Label.Root>
	{#if useChild}
		<Input.Root id="test-input" bind:value {...restProps}>
			{#snippet child({ props })}
				<input
					{...props}
					data-testid="input"
					data-custom-child=""
					oninput={(e) => {
						(props.oninput as ((ev: Event) => void) | undefined)?.(e);
						onInputEvent?.(e.currentTarget.value);
					}}
					onchange={(e) => onChangeEvent?.(e.currentTarget.value)}
				/>
			{/snippet}
		</Input.Root>
	{:else}
		<Input.Root
			id="test-input"
			data-testid="input"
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
			value = "from-binding";
		}}
	>
		Set
	</button>
	<div data-testid="value">{value}</div>
</main>
