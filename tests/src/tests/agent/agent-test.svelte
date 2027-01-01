<script lang="ts">
	import {
		Accordion,
		AlertDialog,
		Button,
		Checkbox,
		Collapsible,
		Dialog,
		DropdownMenu,
		Input,
		Label,
		PinInput,
		RadioGroup,
		Select,
		Slider,
		Switch,
		Tabs,
		Textarea,
	} from "bits-ui";

	let tab = $state("general");
	let projectName = $state("Apollo");
	let notes = $state("Initial notes");
	let nativeUrl = $state("https://example.com");
	let region = $state("us-east");
	let tier = $state("pro");
	let autoDeploy = $state(false);
	let analytics = $state(false);
	let concurrency = $state(4);
	let autoRenew = $state(true);
	let taxOpen = $state(false);
	let taxId = $state("TAX-999");
	let pin = $state("1234");
	let dialogOpen = $state(false);
	let inviteEmail = $state("");
	let accordionVal = $state("");
	let ssoEnabled = $state(false);

	let savedCount = $state(0);
	let creditsBought = $state(0);
	let janeRole = $state("Editor");
	let janeRemoved = $state(false);
	let projectDeleted = $state(false);
	let deleteOpen = $state(false);
	let invitedEmail = $state("");

	const regions = [
		{ value: "us-east", label: "US East" },
		{ value: "eu-central", label: "EU Central" },
		{ value: "ap-northeast", label: "Asia Pacific" },
	];
</script>

<div data-testid="state-project">{projectName}</div>
<div data-testid="state-notes">{notes}</div>
<div data-testid="state-native">{nativeUrl}</div>
<div data-testid="state-region">{region}</div>
<div data-testid="state-tier">{tier}</div>
<div data-testid="state-autodeploy">{String(autoDeploy)}</div>
<div data-testid="state-analytics">{String(analytics)}</div>
<div data-testid="state-concurrency">{concurrency}</div>
<div data-testid="state-autorenew">{String(autoRenew)}</div>
<div data-testid="state-taxid">{taxId}</div>
<div data-testid="state-pin">{pin}</div>
<div data-testid="state-sso">{String(ssoEnabled)}</div>
<div data-testid="state-saved">{savedCount}</div>
<div data-testid="state-credits">{creditsBought}</div>
<div data-testid="state-jane-role">{janeRole}</div>
<div data-testid="state-jane-removed">{String(janeRemoved)}</div>
<div data-testid="state-deleted">{String(projectDeleted)}</div>
<div data-testid="state-invited">{invitedEmail}</div>

<Tabs.Root bind:value={tab}>
	<Tabs.List aria-label="Settings tabs">
		<Tabs.Trigger value="general">General</Tabs.Trigger>
		<Tabs.Trigger value="billing">Billing</Tabs.Trigger>
		<Tabs.Trigger value="security">Security</Tabs.Trigger>
	</Tabs.List>

	<Tabs.Content value="general">
		<section aria-label="General">
			<Label.Root for="proj-name">Project name</Label.Root>
			<Input.Root id="proj-name" bind:value={projectName} />

			<Label.Root for="proj-notes">Release notes</Label.Root>
			<Textarea.Root id="proj-notes" bind:value={notes} />

			<label for="native-url">Webhook URL</label>
			<input id="native-url" type="url" bind:value={nativeUrl} />

			<Select.Root type="single" bind:value={region} items={regions}>
				<Select.Trigger aria-label="Deployment region">
					{regions.find((r) => r.value === region)?.label}
				</Select.Trigger>
				<Select.Portal>
					<Select.Content>
						{#each regions as r (r.value)}
							<Select.Item value={r.value} label={r.label}>{r.label}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Portal>
			</Select.Root>

			<RadioGroup.Root bind:value={tier} aria-label="Environment tier">
				<RadioGroup.Item id="t-hobby" value="hobby" />
				<Label.Root for="t-hobby">Hobby</Label.Root>
				<RadioGroup.Item id="t-pro" value="pro" />
				<Label.Root for="t-pro">Pro</Label.Root>
				<RadioGroup.Item id="t-ent" value="enterprise" />
				<Label.Root for="t-ent">Enterprise</Label.Root>
			</RadioGroup.Root>

			<Switch.Root id="sw-deploy" aria-label="Auto deploy" bind:checked={autoDeploy}>
				<Switch.Thumb />
			</Switch.Root>

			<Checkbox.Root
				id="cb-analytics"
				aria-label="Enable analytics"
				bind:checked={analytics}
			/>

			<Slider.Root
				type="single"
				bind:value={concurrency}
				min={1}
				max={16}
				step={1}
				aria-label="Concurrency limit"
			>
				<Slider.Range />
				<Slider.Thumb index={0} aria-label="Concurrency limit" />
			</Slider.Root>

			<table>
				<tbody>
					<tr data-agent-row>
						<td>Jane Doe</td>
						<td>
							<DropdownMenu.Root>
								<DropdownMenu.Trigger aria-label="Member actions"
									>Actions</DropdownMenu.Trigger
								>
								<DropdownMenu.Portal>
									<DropdownMenu.Content>
										<DropdownMenu.Item onSelect={() => (janeRole = "Admin")}>
											Promote to Admin
										</DropdownMenu.Item>
										<DropdownMenu.Item
											data-agent-confirm="Remove Jane Doe from workspace"
											onSelect={() => (janeRemoved = true)}
										>
											Remove Member
										</DropdownMenu.Item>
									</DropdownMenu.Content>
								</DropdownMenu.Portal>
							</DropdownMenu.Root>
						</td>
					</tr>
				</tbody>
			</table>

			<Dialog.Root bind:open={dialogOpen}>
				<Dialog.Trigger>Invite member</Dialog.Trigger>
				<Dialog.Portal>
					<Dialog.Content>
						<Dialog.Title>Invite teammate</Dialog.Title>
						<Label.Root for="inv-email">Member email</Label.Root>
						<Input.Root id="inv-email" bind:value={inviteEmail} />
						<Button.Root
							type="button"
							onclick={() => {
								invitedEmail = inviteEmail;
								dialogOpen = false;
							}}
						>
							Send invite
						</Button.Root>
					</Dialog.Content>
				</Dialog.Portal>
			</Dialog.Root>

			<AlertDialog.Root bind:open={deleteOpen}>
				<AlertDialog.Trigger>Delete project</AlertDialog.Trigger>
				<AlertDialog.Portal>
					<AlertDialog.Content>
						<AlertDialog.Title>Delete Apollo?</AlertDialog.Title>
						<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
						<AlertDialog.Action
							data-agent-confirm="Permanently delete project Apollo"
							onclick={() => {
								projectDeleted = true;
								deleteOpen = false;
							}}
						>
							Confirm delete
						</AlertDialog.Action>
					</AlertDialog.Content>
				</AlertDialog.Portal>
			</AlertDialog.Root>

			<Button.Root type="button" onclick={() => (savedCount += 1)}>Save changes</Button.Root>
		</section>
	</Tabs.Content>

	<Tabs.Content value="billing">
		<section aria-label="Billing">
			<Switch.Root id="sw-renew" aria-label="Auto renew" bind:checked={autoRenew}>
				<Switch.Thumb />
			</Switch.Root>

			<Collapsible.Root bind:open={taxOpen}>
				<Collapsible.Trigger>Tax details</Collapsible.Trigger>
				<Collapsible.Content>
					<div data-agent-secret>
						<Label.Root for="tax-input">Tax ID</Label.Root>
						<Input.Root id="tax-input" bind:value={taxId} />
					</div>
				</Collapsible.Content>
			</Collapsible.Root>

			<Button.Root
				type="button"
				data-agent-confirm="Charges $20 for credits"
				onclick={() => (creditsBought += 1000)}
			>
				Buy credits
			</Button.Root>
		</section>
	</Tabs.Content>

	<Tabs.Content value="security">
		<section aria-label="Security">
			<Label.Root for="pin-field">Verification PIN</Label.Root>
			<PinInput.Root inputId="pin-field" bind:value={pin} maxlength={4}>
				{#snippet children({ cells })}
					{#each cells as cell, i (i)}
						<PinInput.Cell {cell}>{cell.char ?? ""}</PinInput.Cell>
					{/each}
				{/snippet}
			</PinInput.Root>

			<Accordion.Root type="single" bind:value={accordionVal} aria-label="Security policies">
				<Accordion.Item value="sso">
					<Accordion.Header>
						<Accordion.Trigger>SSO Policy</Accordion.Trigger>
					</Accordion.Header>
					<Accordion.Content>
						<Switch.Root id="sw-sso" aria-label="Enforce SSO" bind:checked={ssoEnabled}>
							<Switch.Thumb />
						</Switch.Root>
					</Accordion.Content>
				</Accordion.Item>
			</Accordion.Root>

			<div data-agent-hidden>
				<Label.Root for="hidden-recovery">Recovery codes</Label.Root>
				<Input.Root id="hidden-recovery" value="SECRET-CODES" />
			</div>
		</section>
	</Tabs.Content>
</Tabs.Root>
