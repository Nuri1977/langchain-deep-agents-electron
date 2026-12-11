---
name: sourced-report
description: Write a short report on a topic from web pages, with every claim tied to a source. Use when the user asks for a report, a briefing, or a summary that needs sources.
---

# sourced-report

## Steps

1. Pick two pages that cover the topic. Prefer official documentation.
2. Open each one with `browser_navigate` and read the snapshot.
3. Read `references/report-template.md` in this skill's folder, and follow it exactly.
4. Save the report as `report.md` in the user's workspace if there is one,
   otherwise as `/report.md`, and tell the user where it is.

## Rules

- Every bullet ends with a source number, like [1].
- Use only what the pages say. If they disagree, say so.
