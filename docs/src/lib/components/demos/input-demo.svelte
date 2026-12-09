<script lang="ts">
	import { Input, Label } from "bits-ui";

	let value = $state("");
</script>

<div class="flex w-full max-w-[290px] flex-col gap-1.5">
	<Label.Root for="project-name-demo" class="text-sm font-medium text-foreground">
		Project name
	</Label.Root>
	<Input.Root
		id="project-name-demo"
		bind:value
		placeholder="Apollo"
		class="h-input w-full rounded-card-sm border border-border-input bg-background px-3.5 text-sm text-foreground placeholder:text-foreground-alt/50 focus:border-foreground focus:outline-hidden data-filled:border-dark-40"
	/>
</div>
