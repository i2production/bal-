---
title: Claude Playbook #1 — Spec, Verify, Environment + PRIME
type: other
date: 2026-11-28
summary: Lessons from two top Claude tutorials, turned into rules for our agents and apps. The big idea is to describe exactly what "good" looks like and make Claude check its own work.
---
# Claude Playbook #1

Lessons from 2 videos, read from their transcripts and applied to our setup.

## Video 1 — "Stop Prompting Claude. Use Karpathy's Method Instead" (Austin Marchese)
[Watch](https://www.youtube.com/watch?v=7zZy1QTvokM)

**Layer 1: the spec (what to build)**
- AI is great at things it can measure but bad at context it doesn't have. Your job is to give it that context.
- Start with the **goal**, not the task. "Make a report" is a task. The goal is the decision the report helps you make.
- Let Claude **interview you** first to find the real goal.
- Work **agile, not waterfall**: give small steps, check each result, adjust, repeat. Don't give it everything at once.
- Be precise. Every assumption the AI makes is a chance for the result to drift.
- Ask it to **make you confirm the key decisions** explicitly.

**Layer 2: the verifier (checking the work)**
- Yelling at it or saying "make it better" doesn't help. What helps is **verification**.
- Define what "good" looks like *before* it starts. Vague: "make it look good." Precise: "3 sections, each one ends with a recommendation."
- Use a **second AI as a critic**, to check the first one's work.
- Pull in **outside signals**, for example checking that the site really deployed, or comparing against past examples.
- According to the creator of Claude Code, giving Claude a feedback loop makes results 2–3× better.

**Layer 3: the environment (the workshop)**
- Have a **CLAUDE.md** with how the project works, your rules, and "include a verification plan before any multi-step build."
- Keep a **knowledge base**: organised folders of your own information. Your data is your moat.
- **Make a skill for anything you do repeatedly**, and fix it every time it fails.
- Sort rules into 3 groups: **always do / ask first / never do.** For critical rules, use hooks (rules enforced by the tool), not just text.
- Karpathy's main point: *you can outsource your thinking, but not your understanding.*

## Video 2 — "How To Use Claude Better Than 99% Of People" (Sandeep Swadia)
[Watch](https://www.youtube.com/watch?v=28TGfTZweqw)

- Claude is a set of tools: **Chat** (think), **Projects** (remember), **Cowork** (do tasks on your computer), **Code** (build), **Chrome** (browse).
- Use it as a **thinking partner**, not a copy-paste machine. Ask it to push back on your weak points.
- 3 moves for when results are bad: **give rich context** (files, connectors), **ground answers in research and ask "is this verified?"**, and **learn as you go** by opening a second chat to ask about anything you don't understand.
- **Projects with instructions** mean you don't start from zero each time. Write the brief yourself: who you are, your tone, what to avoid.
- **The PRIME framework:**
  - **P**urpose: the exact goal
  - **R**esearch: give it facts and data, or ask it to find them and verify them
  - **I**nterview: "Ask me questions before you answer"
  - **M**echanics: the format (list, table, length, tone)
  - **E**xamples: show what "good" looks like
- With Cowork or Code, give access only to one specific folder (a "sandbox").

## How we apply this to our setup
1. **Every app request uses PRIME**, and ends with: "Interview me first, then plan, then build in small steps."
2. **Our agents get a "good looks like" checklist** and must check their own output before sending. (Trend hunter already has a scoring filter.)
3. **The bal- repo needs a CLAUDE.md** with the app list, design rules and iPhone limits, plus always / ask first / never rules.
4. **Make skills for repeated jobs**: company analysis, the IELTS essay check, and the app design brief.
5. **Your part:** understand the goal yourself. Claude builds, but you decide what's worth building.
