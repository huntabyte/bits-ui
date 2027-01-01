<script lang="ts">
	import { page } from "$app/state";
	import { cn } from "#lib/utils/styles.js";
	import type { Component } from "svelte";
	import Metadata from "./metadata.svelte";
	import type { TocItem } from "#lib/utils/use-toc.svelte.js";
	import Toc from "./toc/toc.svelte";
	import type { APISchema } from "#lib/content/types.js";
	import type { AgentSupportSchema } from "#lib/content/agent-support.js";
	import type { DocMetadata } from "#lib/utils/docs.js";
	import AgentSection from "./agent-section.svelte";
	import DocPageHeader from "./doc-page-header.svelte";
	import SidebarSponsor from "./sidebar-sponsor.svelte";
	import DocsPager from "./docs-pager.svelte";

	let {
		component,
		metadata,
		schemas = [],
		agentSupport,
	}: {
		component: Component;
		metadata: DocMetadata;
		schemas?: APISchema[];
		agentSupport?: AgentSupportSchema;
	} = $props();

	const PageComponent = $derived(component);

	const apiSchemaToc: TocItem | null = $derived.by(() => {
		if (!schemas.length) return null;

		return {
			title: "API Reference",
			url: "#api-reference",
			items: schemas.map((schema) => ({
				title: schema.title,
				url: `#${schema.title.toLowerCase()}`,
			})),
		};
	});

	const agentSupportToc: TocItem | null = $derived.by(() => {
		if (!agentSupport) return null;
		return {
			title: "Agent Support",
			url: "#agent-support",
		};
	});

	const fullToc = $derived([
		...metadata.toc,
		...(apiSchemaToc ? [apiSchemaToc] : []),
		...(agentSupportToc ? [agentSupportToc] : []),
	]);
	const metaTitle = $derived(
		page.url.pathname.startsWith("/docs/agents/")
			? `${metadata.title} - Agents`
			: metadata.title
	);
</script>

<Metadata {...metadata} title={metaTitle} />

<div
	class={cn(
		"relative flex flex-row-reverse pt-8 pr-4 pl-4 sm:pt-16 md:pl-0 lg:gap-10 xl:grid-cols-[1fr_220px]",
		page.error ?? "xl:grid"
	)}
>
	{#if !page.error}
		<aside class="order-2 hidden text-sm xl:block">
			<div
				class="sticky top-[var(--header-height)] -mt-16 flex h-[calc(100vh-var(--header-height))] flex-col gap-4 overflow-hidden pt-6"
			>
				{#key metadata.title}
					<Toc toc={{ items: fullToc }} />
				{/key}
				<SidebarSponsor />
			</div>
		</aside>
	{/if}
	<div class="order-1 mx-auto w-full min-w-0 md:max-w-[760px]">
		<main class="markdown pb-24" id="main-content">
			<DocPageHeader {metadata} />
			<PageComponent {schemas} />
			{#if agentSupport}
				<AgentSection {agentSupport} />
			{/if}
			<DocsPager />
		</main>
	</div>
</div>
