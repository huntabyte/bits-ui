---
"bits-ui": patch
---

fix(Menu): use `textValue` for typeahead on `Item`, `CheckboxItem`, `RadioItem` and `SubTrigger` (it was ignored and typeahead always matched the text content)
