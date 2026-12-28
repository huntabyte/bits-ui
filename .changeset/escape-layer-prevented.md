---
"bits-ui": patch
---

fix(EscapeLayer): keep layers open when a child has already prevented the Escape keydown. Date and time field segments no longer prevent Escape, so pressing it in a segment still closes the surrounding layer
