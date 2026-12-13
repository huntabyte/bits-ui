<script lang="ts">
	import { Command } from "bits-ui";
	let items = $state(["Colombo", "Kolkata", "Indianapolis", "Indiana Knox", "Marengo"]);
</script>

<button onclick={() => (items = [...items].reverse())}>Reverse</button>
<Command.Root shouldFilter={false}>
	<Command.Input aria-label="Search cities" data-testid="input" />
	<Command.List>
		<Command.Viewport>
			<!-- unkeyed on purpose: reordering moves values between item elements -->
			{#each items as item}
				<Command.Item value={item}>{item}</Command.Item>
			{/each}
		</Command.Viewport>
	</Command.List>
</Command.Root>
