---
name: deep-research
description: Research a question in depth, in rounds, and write a sourced report to reports/. Use in Research mode, or when the user asks for deep research on a topic.
---

# deep-research

## Workflow

1. **Plan.** Write the plan with `write_todos`: the question, three to five sub-questions,
   and what a good answer must contain.
2. **Research in rounds.** For each round, send the open sub-questions to the
   `researcher` subagent with `task`, one sub-question per call. When there are more than
   three, dispatch them from `eval` with `task()` and `Promise.all`.
3. **Review the round.** Read the briefs. Mark answered sub-questions done. If a gap
   remains, write at most two new sub-questions for the next round.
4. **Stop** after round 3, or earlier when every sub-question is answered.
5. **Draft** the report with `references/report-template.md`. Number the sources once,
   across all rounds.
6. **Check.** Send the draft and its sources to the `critic` subagent and apply its fixes.
7. **Save** the report as `reports/<short-topic>.md` in the workspace (or `/reports/`
   without one) with `write_file`. The user approves the write; if they reject it, read
   their reason, fix the report, and try once more.

## Budgets

- Each researcher call: 2 to 5 tool calls (searches or page reads). Never more.
- At most 3 rounds, and at most 12 researcher calls in all.
- If you run out of budget, write the report with what you have, and list the open
  questions under "Not yet answered".

## Rules

- Every claim ends with a source number, like [3]. No source, no claim.
- If sources disagree, say so and cite both.
- Use `tavily_search` to find pages when it's available; otherwise go to known
  official documentation.
