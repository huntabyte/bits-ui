<script lang="ts">
	import { Command } from "bits-ui";

	const all = ["Colombo", "Kolkata", "Indianapolis", "Indiana Knox", "Marengo", "Vincennes"];
	let search = $state("");
	let items = $state(all);
	let selected = $state("");
	let value = $state("");
	let shouldFilter = $state(false);

	function showResults() {
		const query = search.toLowerCase();
		const prefix = all.filter((item) => item.toLowerCase().startsWith(query));
		const rest = all.filter(
			(item) => !prefix.includes(item) && item.toLowerCase().includes(query)
		);
		items = [...prefix, ...rest];
	}
</script>

<button onclick={showResults}>Show external results</button>
<button onclick={() => (value = "Indiana Knox")}>Set controlled value</button>
<button onclick={() => (shouldFilter = !shouldFilter)}>Toggle internal filter</button>
<Command.Root bind:value {shouldFilter}>
	<Command.Input bind:value={search} aria-label="Search cities" />
	<Command.List>
		<Command.Viewport>
			{#each items as item (item)}
				<Command.Item
					value={item}
					id={item.toLowerCase().replaceAll(" ", "-")}
					onSelect={() => (selected = item)}
				>
					{item}
				</Command.Item>
			{/each}
		</Command.Viewport>
	</Command.List>
</Command.Root>
<output data-testid="chosen-city">{selected}</output>
