# AI Research Organizer

**Get to research insights you can trust, faster.** An AI-assisted synthesis tool for product designers and user researchers. Speed is the baseline; trust is the point. The AI drafts evidence, themes and insights, **every insight stays traceable to the exact words a participant said**, and the researcher decides what becomes a finding.

**Live demo:** https://hongzhe-ops.github.io/ai-research-organizer/

The interface and the demo study are available in Chinese and English (Chinese by default, with an English toggle in the header). The demo opens with a fictional study, *Freelance designers and client feedback*, so it can be explored without an API key. Connect your own Anthropic or OpenAI key in Settings to analyse your own material.

## The problem

Qualitative synthesis is slow, and AI makes it faster in a way researchers don't trust. Secondary research for this project found:

- Manual work is the top frustration in synthesis, and reading and structuring data are the biggest pain points (Lyssna Research Synthesis Report 2025).
- Trust in AI drops as tasks become more interpretive. It is high for summarising and much lower for turning findings into recommendations.
- AI-generated quotes are the weakest link. In a workshop where the same synthesis prompt was run many times, every participant found misquoted or invented passages.
- The risk is not only wrong output but *automation bias*: researchers accepting AI groupings without thinking.

## Design principles

| Principle | How it shows up in the product |
| --- | --- |
| **Evidence before conclusions** | An insight is never shown without its quotes. Insights the AI drafts without evidence are discarded. |
| **AI proposes, the researcher decides** | AI drafts are drawn in *pencil* (dashed). Researcher decisions are in *ink* (solid). Nothing turns to ink without a human action. |
| **Show the counter-evidence** | Every insight shows quotes that challenge it next to the quotes that support it. The AI is instructed to look for them. |
| **Coverage, not confidence** | No made-up confidence scores. Insights show how many participants and sources stand behind them, and flag claims that rest on a single person. |
| **Every decision is traceable** | Edits and rejections require a reason. The activity log records what the AI proposed and what the researcher decided. |

## The six-step flow

`01 Import sources → 02 Extract evidence → 03 Organize themes → 04 Generate insights → 05 Human validation → 06 Export findings`

Every step tells you what to do now, how much is left to review, and what comes next. You can move between steps freely.

## Friction matched to risk

| Action | Interaction |
| --- | --- |
| Confirm a quote | One click, or confirm all drafts from a source at once |
| Annotate a quote | Edit in place |
| Adjust themes | Drag, merge, split, rename, lock |
| Reject an AI insight | Quick reason chips, note optional |
| Confirm a low-risk insight | One click from the list, or all at once (only drafts with supporting evidence and no risk flags) |
| Confirm a flagged insight | Single participant, disagreement or affected by a change: only after opening its evidence |
| Rewrite a finding | Every earlier wording is kept in its history |
| Not sure yet | Park it for further investigation with a reason; it waits in the validation queue |

## The evidence workspace

Three linked columns: sources and participants on the left, the transcript with evidence highlighted in the middle, insights and decisions on the right. Select an insight and its supporting (yellow) and challenging (red) quotes light up in the transcripts, with previous/next navigation across sources. Click any highlight to see which themes and insights use it. Select any passage to add evidence the AI missed.

## Exploring leads while collecting evidence

Step 02 has an optional *Explore leads* panel. Recurring words are counted locally in the browser (no AI) and filter the quotes in one click. Optionally, the AI suggests keywords and early opportunities, each tied to the quotes behind it; an opportunity can be kept as a draft and carried into synthesis.

## What the AI produces

From the evidence you collect, the AI writes **key points** for each theme, drafts **insights** with supporting and challenging quotes, and suggests **opportunities** ("How might we…") that follow from those insights. Everything arrives as a pencil draft for you to decide on.

No API key? Copy the generated prompt into an AI chat you already use (such as Claude), paste the reply back, and it goes through the same checks: invented quotes and ids are dropped.

## Evidence-chain integrity

A step only shows as done when it has real output. An insight cannot be confirmed or exported without at least one supporting quote, and step 05 is an insight checklist that flags anything missing evidence, resting on one participant, or showing disagreement.

## Making AI judgements checkable

Every supporting or challenging quote carries the AI's one-line reason for linking it, marked as an AI judgement to check against the source. Change the link and the AI reason is removed, so what remains is always the researcher's call.

## Built-in usability test mode

Settings → Usability test mode loads the demo with three planted AI errors: a quote wrongly marked as supporting, an overgeneralisation from one participant, and a quote whose meaning was misread. The tool records which errors the participant catches, how long each decision takes, and how long it takes to first open the source, then shows the results ready to copy.

## Designed failure states

| Situation | What the product does |
| --- | --- |
| AI quotes something that isn't in the source | Blocked and listed with the reason |
| Too little evidence to draw insights | Warns and suggests adding material before drafting |
| Participants disagree | Flags "Views differ" and shows both sides |
| A source is deleted | Shows the impact first, then marks affected insights "Needs review" |
| AI is re-run | Keeps every human decision and summarises what changed |
| An AI request fails | Keeps finished work and offers a retry |
| Analysis takes a while | Shows each stage and can be cancelled |

## Key interaction decisions

- **Verbatim check.** Every quote the AI proposes is matched against the source text before it is shown. Quotes that don't appear in the source are discarded, and the activity log reports how many.
- **Two-way trace.** From an insight you can open any quote in its source, highlighted in context. From any highlight in a source you can see which themes and insights rely on it.
- **Light friction before confirming.** An insight can only be confirmed from its evidence panel, so the researcher has to look at the supporting and challenging quotes first.
- **Locked themes.** The researcher can lock a theme. Re-running AI clustering never renames, splits or removes locked, confirmed or edited themes, and never proposes rejected themes again.
- **Researcher-added evidence.** Select any passage in a source to add a quote the AI missed. It is marked as added by you.

## Built with

React, TypeScript, Vite, Tailwind CSS, Zustand and PDF.js. It runs entirely in the browser. Data is stored in `localStorage`, and AI calls go straight from the browser to the provider you choose, using your own key.

```bash
npm install
npm run dev
node --experimental-strip-types scripts/check-demo.ts   # verifies every demo quote exists in its source
```

## Notes

- All demo participants, quotes and forum posts are fictional.
- Your API key and research material stay in your browser, except when you run AI analysis, which sends the material to the AI provider you selected.
