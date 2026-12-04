---
title: Input
description: A headless text input primitive with bindable value state and built-in agent support.
navLabel: New
---

<script>
	import { APISection, ComponentPreview, InputDemo } from '#lib/components/index.js'
	let { schemas } = $props()
</script>

<ComponentPreview name="input-demo" componentName="Input" variant="preview">

{#snippet preview()}
<InputDemo />
{/snippet}

</ComponentPreview>

## Structure

```svelte
<script lang="ts">
  import { Input } from "bits-ui";
</script>

<Input.Root />
```

## Managing Value State

### Two-Way Binding

Use `bind:value` for automatic state synchronization:

```svelte
<script lang="ts">
  import { Input } from "bits-ui";

  let name = $state("Apollo");
</script>

<Input.Root bind:value={name} placeholder="Project name" />
```

### Callback

Use `onValueChange` to react whenever the value updates from user input or an agent action:

```svelte
<Input.Root value={name} onValueChange={(next) => (name = next)} />
```

<APISection {schemas} />
