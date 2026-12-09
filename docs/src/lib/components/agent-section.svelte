<script lang="ts">
	import { Button } from "bits-ui";
	import Check from "phosphor-svelte/lib/Check";
	import CopySimple from "phosphor-svelte/lib/CopySimple";
	import Code from "#lib/components/markdown/code.svelte";
	import { h2 as H2, p as P } from "#lib/components/markdown/index.js";
	import * as Table from "#lib/components/ui/table/index.js";
	import { agentExamplesHtml } from "#lib/content/agent-examples.generated.js";
	import type { AgentSupportSchema, AgentTrait } from "#lib/content/agent-support.js";
	import { parseMarkdown } from "#lib/utils/index.js";

	let { agentSupport }: { agentSupport: AgentSupportSchema } = $props();

	const traitLinks: Record<AgentTrait, string> = {
		"Closed list": "/docs/agents/api-reference#bitagentdescriptor",
		"Auto-reveals": "/docs/agents/overview#how-targeting-works",
		"Per-item confirm": "/docs/agents/safety#data-agent-confirm",
		"Modal isolation": "/docs/agents/safety#modal-isolation",
		"Secret by default": "/docs/agents/safety#fields-marked-secret-automatically",
		"Auto-secret": "/docs/agents/safety#fields-marked-secret-automatically",
		"Portaled content": "/docs/agents/api-reference#createagentoptions",
	};

	const highlightedExample = $derived(agentExamplesHtml[agentSupport.component] ?? null);

	let copied = $state(false);
	let copyTimeout: ReturnType<typeof setTimeout> | undefined;

	function copyExample() {
		if (typeof navigator === "undefined" || !navigator.clipboard) return;
		navigator.clipboard.writeText(agentSupport.example);
		copied = true;
		clearTimeout(copyTimeout);
		copyTimeout = setTimeout(() => {
			copied = false;
		}, 1800);
	}
</script>

<section class="mt-4" aria-labelledby="agent-support">
	<H2 id="agent-support">Agent Support</H2>

	<P class="mt-3! mb-3!">
		{@html parseMarkdown(agentSupport.summary)}
	</P>

	{#if agentSupport.traits?.length}
		<p class="mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-foreground-alt">
			{#each agentSupport.traits as trait, i (trait)}
				{#if i > 0}
					<span aria-hidden="true">·</span>
				{/if}
				<a
					href={traitLinks[trait]}
					class="underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
				>
					{trait}
				</a>
			{/each}
		</p>
	{/if}

	<div class="flex flex-col gap-6">
		{#if agentSupport.actions.length}
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<Table.Head class="w-[42%] pr-2 whitespace-nowrap sm:w-[38%]">
							Action
						</Table.Head>
						<Table.Head class="w-[58%] whitespace-nowrap sm:w-[62%]">
							Description
						</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each agentSupport.actions as action (action.name)}
						<Table.Row>
							<Table.Cell class="pr-2 align-baseline">
								<Code
									class="h-fit max-w-full flex-wrap justify-start py-1 text-left leading-snug"
								>
									<span class="font-semibold text-foreground">{action.name}</span
									><span>({action.args ?? ""})</span>
								</Code>
							</Table.Cell>
							<Table.Cell class="align-baseline">
								<p class="text-sm leading-[1.5rem]">
									{@html parseMarkdown(action.description)}
								</p>
							</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		{/if}

		<Table.Root>
			<Table.Header>
				<Table.Row>
					<Table.Head class="w-[42%] pr-2 whitespace-nowrap sm:w-[38%]">State</Table.Head>
					<Table.Head class="w-[58%] whitespace-nowrap sm:w-[62%]">
						Description
					</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				<Table.Row>
					<Table.Cell class="pr-2 align-baseline">
						<Code
							class="h-fit max-w-full flex-wrap justify-start py-1 text-left leading-snug"
						>
							<span class="font-semibold text-foreground">component</span><span
								>: "{agentSupport.component}"</span
							>
						</Code>
					</Table.Cell>
					<Table.Cell class="align-baseline">
						<p class="text-sm leading-[1.5rem]">
							Component kind returned in <code class="font-mono text-[0.9em]"
								>snapshot()</code
							>.
						</p>
					</Table.Cell>
				</Table.Row>
				{#each agentSupport.state as item (item.field)}
					<Table.Row>
						<Table.Cell class="pr-2 align-baseline">
							<Code
								class="h-fit max-w-full flex-wrap justify-start py-1 text-left leading-snug"
							>
								<span class="font-semibold text-foreground">{item.field}</span><span
									>: {item.type}</span
								>
							</Code>
						</Table.Cell>
						<Table.Cell class="align-baseline">
							<p class="text-sm leading-[1.5rem]">
								{@html parseMarkdown(item.description)}
							</p>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>

		{#if agentSupport.notes?.length}
			<ul class="my-0 ml-5 list-disc space-y-2 text-sm leading-6 text-foreground/90">
				{#each agentSupport.notes as note (note)}
					<li>{@html parseMarkdown(note)}</li>
				{/each}
			</ul>
		{/if}

		<figure data-rehype-pretty-code-figure class="relative">
			<Button.Root
				type="button"
				onclick={copyExample}
				aria-label="Copy"
				data-copy-code
				class="absolute top-3 right-3 z-10 inline-flex items-center justify-center rounded-md px-2 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden"
			>
				{#if copied}
					<Check class="size-4" />
				{:else}
					<CopySimple class="size-4" />
				{/if}
			</Button.Root>
			{#if highlightedExample}
				{@html highlightedExample}
			{:else}
				<pre
					class="relative mt-0 mb-0 overflow-x-auto rounded-card border-2 border-muted py-5 text-sm font-semibold"><code
						data-language="ts">{agentSupport.example}</code
					></pre>
			{/if}
		</figure>
	</div>
</section>
