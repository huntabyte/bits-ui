<script lang="ts">
	import { DropdownMenu } from "bits-ui";

	let value = $state<string[]>(["1"]);
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger data-testid="trigger">open</DropdownMenu.Trigger>
	<DropdownMenu.Content data-testid="content">
		<DropdownMenu.CheckboxGroup
			bind:value={
				() => value,
				(v) => {
					if (v.length !== 1) return;
					value = v;
				}
			}
		>
			<DropdownMenu.CheckboxItem data-testid="one" value="1" closeOnSelect={false}>
				One
			</DropdownMenu.CheckboxItem>
			<DropdownMenu.CheckboxItem data-testid="two" value="2" closeOnSelect={false}>
				Two
			</DropdownMenu.CheckboxItem>
		</DropdownMenu.CheckboxGroup>
	</DropdownMenu.Content>
</DropdownMenu.Root>
