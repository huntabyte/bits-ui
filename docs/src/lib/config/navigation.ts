import type { Component } from "svelte";
import CalendarBlank from "phosphor-svelte/lib/CalendarBlank";
import CirclesThreePlus from "phosphor-svelte/lib/CirclesThreePlus";
import CodeBlock from "phosphor-svelte/lib/CodeBlock";
import Compass from "phosphor-svelte/lib/Compass";
import Link from "phosphor-svelte/lib/Link";
import Palette from "phosphor-svelte/lib/Palette";
import Resize from "phosphor-svelte/lib/Resize";
import Robot from "phosphor-svelte/lib/Robot";
import Sticker from "phosphor-svelte/lib/Sticker";
import { agentDocs, componentDocs, typeHelperDocs, utilityDocs } from "#content/index.js";

export type NavItem = {
	title: string;
	href?: string;
	disabled?: boolean;
	external?: boolean;
	label?: string;
	icon?: Component;
};

export type SidebarNavItem = NavItem & {
	items: SidebarNavItem[];
};

export type NavItemWithChildren = NavItem & {
	items: NavItemWithChildren[];
};

export type Navigation = {
	main: NavItem[];
	sidebar: SidebarNavItem[];
};

const filteredComponents = componentDocs;

const AGENT_DOC_ORDER = ["overview", "safety", "ui-sdk", "api-reference"];

/**
 * Generates the navigation items for the Agents / WebMCP section of the sidebar.
 */
function generateAgentsNav(): SidebarNavItem[] {
	const agentNavItems: SidebarNavItem[] = [];

	for (const doc of agentDocs) {
		agentNavItems.push({
			title: doc.title,
			href: `/docs/agents/${doc.slug}`,
			label: "navLabel" in doc ? (doc.navLabel as string) : undefined,
			items: [],
		});
	}

	agentNavItems.sort((a, b) => {
		const slugA = a.href?.split("/").pop() ?? "";
		const slugB = b.href?.split("/").pop() ?? "";
		const idxA = AGENT_DOC_ORDER.indexOf(slugA);
		const idxB = AGENT_DOC_ORDER.indexOf(slugB);
		if (idxA !== -1 && idxB !== -1) return idxA - idxB;
		if (idxA !== -1) return -1;
		if (idxB !== -1) return 1;
		return a.title.localeCompare(b.title);
	});

	return agentNavItems;
}

/**
 * Generates the navigation items for the components section of the sidebar.
 */
function generateComponentsNav() {
	const componentNavItems: SidebarNavItem[] = [];

	for (const comp of filteredComponents) {
		componentNavItems.push({
			title: comp.title,
			href: `/docs/components/${comp.slug}`,
			label: "navLabel" in comp ? (comp.navLabel as string) : undefined,
			items: [],
		});
	}

	componentNavItems.sort((a, b) => a.title.localeCompare(b.title));
	return componentNavItems;
}

/**
 * Generates the navigation items for the utilities section of the sidebar.
 */
function generateUtilitiesNav(): SidebarNavItem[] {
	const utilityNavItems: SidebarNavItem[] = [];

	for (const comp of utilityDocs) {
		utilityNavItems.push({
			title: comp.title,
			href: `/docs/utilities/${comp.slug}`,
			items: [],
		});
	}

	utilityNavItems.sort((a, b) => a.title.localeCompare(b.title));
	return utilityNavItems;
}

/**
 * Generates the navigation items for the type helpers section of the sidebar.
 */
function generateTypeHelpersNav(): SidebarNavItem[] {
	const utilityNavItems: SidebarNavItem[] = [];

	for (const comp of typeHelperDocs) {
		utilityNavItems.push({
			title: comp.title,
			href: `/docs/type-helpers/${comp.slug}`,
			items: [],
		});
	}

	utilityNavItems.sort((a, b) => a.title.localeCompare(b.title));
	return utilityNavItems;
}

function generateOverviewNav(): SidebarNavItem[] {
	return [
		{
			title: "Introduction",
			href: "/docs/introduction",
			items: [],
			icon: Sticker,
		},
		{
			title: "Getting Started",
			href: "/docs/getting-started",
			items: [],
			icon: Compass,
		},
		{
			title: "Child Snippet",
			href: "/docs/child-snippet",
			items: [],
			icon: CodeBlock,
		},
		{
			title: "Ref",
			href: "/docs/ref",
			items: [],
			icon: Link,
		},
		{
			title: "Transitions",
			href: "/docs/transitions",
			items: [],
			icon: Resize,
		},
		{
			title: "Styling",
			href: "/docs/styling",
			items: [],
			icon: Palette,
		},
		{
			title: "Dates",
			href: "/docs/dates",
			items: [],
			icon: CalendarBlank,
		},
		{
			title: "State Management",
			href: "/docs/state-management",
			items: [],
			icon: CirclesThreePlus,
		},
		{
			title: "llms.txt",
			href: "/docs/llms",
			items: [],
			icon: Robot,
		},
	];
}

export const navigation: Navigation = {
	main: [
		{
			title: "Docs",
			href: "/docs",
		},
	],
	sidebar: [
		{
			title: "Overview",
			items: generateOverviewNav(),
		},
		{
			title: "Agents",
			label: "New",
			items: generateAgentsNav(),
		},
		{
			title: "Components",
			items: generateComponentsNav(),
		},
		{
			title: "Utilities",
			items: generateUtilitiesNav(),
		},
		{
			title: "Type Helpers",
			items: generateTypeHelpersNav(),
		},
	],
};

export const flatNavigation = navigation.sidebar.flatMap((item) => item.items);
