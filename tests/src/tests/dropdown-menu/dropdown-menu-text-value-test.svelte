<script lang="ts">
	import { DropdownMenu } from "bits-ui";
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger data-testid="trigger">open</DropdownMenu.Trigger>
	<DropdownMenu.Content data-testid="content">
		<DropdownMenu.Item data-testid="apple" textValue="Apple">🍎</DropdownMenu.Item>
		<DropdownMenu.Item data-testid="banana" textValue="Banana">🍌</DropdownMenu.Item>
		<DropdownMenu.CheckboxItem data-testid="cherry" textValue="Cherry"
			>🍒</DropdownMenu.CheckboxItem
		>
		<DropdownMenu.Item data-testid="date">Date</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>
