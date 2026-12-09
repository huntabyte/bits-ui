<script lang="ts">
	import {
		Button,
		Combobox,
		Command,
		Dialog,
		Input,
		Label,
		RadioGroup,
		RatingGroup,
		Select,
		Slider,
		Tabs,
	} from "bits-ui";

	let plan = $state("starter");
	let country = $state("");
	let comboVal = $state("");
	let comboInput = $state("");
	let radioVal = $state("tier-free");
	let tabVal = $state("overview");
	let cmdSearch = $state("");
	let rangeVal = $state([20, 80]);
	let ratingWhole = $state(2);
	let ratingHalf = $state(2.5);
	let scopedDialogOpen = $state(false);
	let scopedEmail = $state("");
	let outsideText = $state("outside");

	const plans = [
		{ value: "starter", label: "Starter" },
		{ value: "enterprise", label: "Enterprise" },
	];

	const comboItems = [
		{ value: "us-east", label: "US East" },
		{ value: "eu-central", label: "EU Central" },
		{ value: "ap-south", label: "Asia South" },
	];

	const filteredComboItems = $derived(
		comboInput === ""
			? comboItems
			: comboItems.filter((item) =>
					item.label.toLowerCase().includes(comboInput.toLowerCase())
				)
	);
</script>

<div data-testid="state-plan">{plan}</div>
<div data-testid="state-country">{country}</div>
<div data-testid="state-combo-val">{comboVal}</div>
<div data-testid="state-combo-input">{comboInput}</div>
<div data-testid="state-radio">{radioVal}</div>
<div data-testid="state-tab">{tabVal}</div>
<div data-testid="state-cmd-search">{cmdSearch}</div>
<div data-testid="state-range">{rangeVal.join(",")}</div>
<div data-testid="state-rating-whole">{ratingWhole}</div>
<div data-testid="state-rating-half">{ratingHalf}</div>
<div data-testid="state-scoped-open">{String(scopedDialogOpen)}</div>
<div data-testid="state-scoped-email">{scopedEmail}</div>

<!-- Outside scoped root -->
<div data-testid="outside-root">
	<Label.Root for="outside-input">Outside field</Label.Root>
	<Input.Root id="outside-input" bind:value={outsideText} />
</div>

<!-- Scoped root container for Finding 7 + all regression controls -->
<div data-testid="scoped-root">
	<!-- Finding 1: items-prop Select with per-option data-agent-confirm -->
	<Select.Root type="single" bind:value={plan} items={plans}>
		<Select.Trigger aria-label="Billing plan">
			{plans.find((p) => p.value === plan)?.label}
		</Select.Trigger>
		<Select.Portal>
			<Select.Content>
				<Select.Item value="starter" label="Starter">Starter</Select.Item>
				<Select.Item
					value="enterprise"
					label="Enterprise"
					data-agent-confirm="Upgrades plan to $500/mo"
				>
					Enterprise
				</Select.Item>
			</Select.Content>
		</Select.Portal>
	</Select.Root>

	<!-- Finding 5: DOM-only Select (no items prop) with Select.Value -->
	<Select.Root type="single" bind:value={country}>
		<Select.Trigger aria-label="Country">
			<Select.Value placeholder="Choose country" data-testid="country-value" />
		</Select.Trigger>
		<Select.Portal>
			<Select.Content>
				<Select.Item value="ca" label="Canada">Canada</Select.Item>
				<Select.Item value="de" label="Germany">Germany</Select.Item>
				<Select.Item
					value="jp"
					label="Japan"
					data-agent-confirm="Requires AP-East legal addendum"
				>
					Japan
				</Select.Item>
			</Select.Content>
		</Select.Portal>
	</Select.Root>

	<!-- Finding 4: Combobox with label-to-value resolution and oninput syncing -->
	<Combobox.Root type="single" bind:value={comboVal} items={comboItems}>
		<Combobox.Input
			aria-label="Primary region"
			data-testid="combo-input"
			oninput={(e) => {
				comboInput = e.currentTarget.value;
			}}
		/>
		<Combobox.Trigger aria-label="Toggle region list">v</Combobox.Trigger>
		<Combobox.Portal>
			<Combobox.Content>
				{#each filteredComboItems as item (item.value)}
					<Combobox.Item value={item.value} label={item.label}>
						{item.label}
					</Combobox.Item>
				{/each}
			</Combobox.Content>
		</Combobox.Portal>
	</Combobox.Root>

	<!-- Findings 1 & 11: RadioGroup with special-char id, data-agent-hidden badge, and per-option confirm -->
	<RadioGroup.Root bind:value={radioVal} aria-label="Support level">
		<RadioGroup.Item id="support:free.0" value="tier-free" />
		<Label.Root for="support:free.0">
			Community <span data-agent-hidden>(default)</span>
		</Label.Root>

		<RadioGroup.Item
			id="support:dedicated.1"
			value="tier-dedicated"
			data-agent-confirm="Adds dedicated SLA fee"
		/>
		<Label.Root for="support:dedicated.1">
			Dedicated <span data-agent-hidden>NEW</span>
		</Label.Root>
	</RadioGroup.Root>

	<!-- Finding 1: Tabs with per-trigger data-agent-confirm -->
	<Tabs.Root bind:value={tabVal}>
		<Tabs.List aria-label="Workspace sections">
			<Tabs.Trigger value="overview">Overview</Tabs.Trigger>
			<Tabs.Trigger value="danger" data-agent-confirm="Opens danger zone">
				Danger Zone
			</Tabs.Trigger>
		</Tabs.List>
		<Tabs.Content value="overview">Overview content</Tabs.Content>
		<Tabs.Content value="danger">Danger content</Tabs.Content>
	</Tabs.Root>

	<!-- Finding 6: Command with bind:value on Command.Input -->
	<Command.Root>
		<Command.Input aria-label="Quick actions" data-testid="cmd-input" bind:value={cmdSearch} />
		<Command.List>
			<Command.Viewport>
				<Command.Item value="deploy">Deploy now</Command.Item>
				<Command.Item value="logs">View logs</Command.Item>
			</Command.Viewport>
		</Command.List>
	</Command.Root>

	<!-- Finding 9: Multi-thumb Slider + whole & half RatingGroups -->
	<Slider.Root
		type="multiple"
		bind:value={rangeVal}
		min={0}
		max={100}
		step={5}
		aria-label="Price range"
	>
		<Slider.Range />
		<Slider.Thumb index={0} aria-label="Min price" />
		<Slider.Thumb index={1} aria-label="Max price" />
	</Slider.Root>

	<RatingGroup.Root bind:value={ratingWhole} max={5} allowHalf={false} aria-label="Whole rating">
		{#snippet children({ items })}
			{#each items as item (item.index)}
				<RatingGroup.Item index={item.index}>{item.index + 1}</RatingGroup.Item>
			{/each}
		{/snippet}
	</RatingGroup.Root>

	<RatingGroup.Root bind:value={ratingHalf} max={5} allowHalf={true} aria-label="Half rating">
		{#snippet children({ items })}
			{#each items as item (item.index)}
				<RatingGroup.Item index={item.index}>{item.index + 1}</RatingGroup.Item>
			{/each}
		{/snippet}
	</RatingGroup.Root>

	<!-- Findings 7 & 10: Portaled Dialog inside scoped root + close by trigger label -->
	<Dialog.Root bind:open={scopedDialogOpen}>
		<Dialog.Trigger>Open modal</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Content>
				<Dialog.Title>Modal title</Dialog.Title>
				<Label.Root for="scoped-email">Contact email</Label.Root>
				<Input.Root id="scoped-email" bind:value={scopedEmail} />
				<Button.Root type="button" onclick={() => (scopedDialogOpen = false)}>
					Done
				</Button.Root>
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
</div>
