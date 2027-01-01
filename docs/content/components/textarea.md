---
title: Textarea
description: A headless multi-line text input primitive with bindable value state and built-in agent support.
navLabel: New
---

<script>
	import { APISection, ComponentPreview, TextareaDemo } from '#lib/components/index.js'
	let { schemas } = $props()
</script>

<ComponentPreview name="textarea-demo" componentName="Textarea" variant="preview">

{#snippet preview()}
<TextareaDemo />
{/snippet}

</ComponentPreview>

## Structure

```svelte
<script lang="ts">
  import { Textarea } from "bits-ui";
</script>

<Textarea.Root />
```

## Managing Value State

### Two-Way Binding

Use `bind:value` for automatic state synchronization:

```svelte
<script lang="ts">
  import { Textarea } from "bits-ui";

  let notes = $state("");
</script>

<Textarea.Root bind:value={notes} rows={4} placeholder="Write release notes..." />
```

### Callback

Use `onValueChange` to react whenever the value updates from user input or an agent action:

```svelte
<Textarea.Root value={notes} onValueChange={(next) => (notes = next)} />
```

<APISection {schemas} />
