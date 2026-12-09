<script lang="ts">
	import { ScrollArea } from "bits-ui";
	import SidebarNavItems from "#lib/components/navigation/sidebar-nav-items.svelte";
	import SidebarNavMainItems from "#lib/components/navigation/sidebar-nav-main-items.svelte";
	import type { SidebarNavItem } from "#lib/config/index.js";

	let { items = [] }: { items: SidebarNavItem[] } = $props();
</script>

{#if items.length}
	<aside
		class="fixed top-[var(--header-height)] hidden h-[calc(100vh-var(--header-height))] w-full shrink-0 border-r border-border md:sticky md:block"
	>
		<ScrollArea.Root>
			<ScrollArea.Viewport
				class="h-full max-h-[calc(100vh-var(--header-height))] w-full shrink-0 "
			>
				<div class="h-full pt-4 pr-4 pb-6 lg:pb-8">
					<nav class="space-y-3">
						<div class="flex w-full flex-col pb-[50px]">
							{#each items as item, index (index)}
								{#if item.title === "Overview"}
									<SidebarNavMainItems items={item.items} />
								{:else}
									<div class="pb-4">
										<h4
											class="mb-1 ml-[9px] flex items-center rounded-md px-2.5 py-2 pl-4 text-xs font-medium text-muted-foreground uppercase"
										>
											{item.title}
											{#if item.label}
												<span
													class="ml-2 rounded-[4px] bg-[#FCDAFE] px-1.5 py-0.5 text-[0.65rem] leading-none font-semibold tracking-normal text-[#2A266B] normal-case"
												>
													{item.label}
												</span>
											{/if}
										</h4>
										{#if item.items}
											<SidebarNavItems items={item.items} />
										{/if}
									</div>
								{/if}
							{/each}
						</div>
					</nav>
				</div>
			</ScrollArea.Viewport>
			<ScrollArea.Scrollbar
				orientation="vertical"
				class="flex w-2.5 touch-none rounded-full border-l border-l-transparent bg-transparent p-px transition-all duration-200 select-none hover:w-3 hover:bg-dark-10 data-[state=hidden]:animate-out data-[state=hidden]:fade-out-0 data-[state=visible]:animate-in data-[state=visible]:fade-in-0"
			>
				<ScrollArea.Thumb class="flex-1 rounded-full bg-muted-foreground" />
			</ScrollArea.Scrollbar>
			<ScrollArea.Corner />
		</ScrollArea.Root>
	</aside>
{/if}
