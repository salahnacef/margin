---
name: "Margin"
description: "Swiss typography for quizzes and visual revision."
colors:
  accent: "#d22d18"
  red: "#e03219"
  accent-soft: "#fff1ec"
  error: "#9a2113"
  success: "#125337"
  paper: "#fafaf8"
  ink: "#131415"
  muted: "#595c5e"
  rule: "#c9c9c6"
  paper-3: "#e8e8e5"
  sheet: "#fff"
typography:
  display:
    fontFamily: "Archivo Variable, sans-serif"
    fontSize: "4rem"
    fontWeight: 600
    lineHeight: 1.06
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Archivo Variable, sans-serif"
    fontSize: "52px"
    fontWeight: 600
    lineHeight: 1.06
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Archivo Variable, sans-serif"
    fontSize: "1.36rem"
    fontWeight: 600
    lineHeight: 1.27
    letterSpacing: "-0.028em"
  topic:
    fontFamily: "Archivo Variable, sans-serif"
    fontSize: "30px"
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Archivo Variable, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "normal"
  label:
    fontFamily: "Archivo Variable, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "normal"
  lesson:
    fontFamily: "Archivo Variable, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "normal"
rounded:
  square: "0px"
  round: "50%"
spacing:
  2xs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.square}"
    padding: "0 24px"
  button-primary-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  button-start:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.sheet}"
    padding: "0 28px"
  button-secondary:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    padding: "0 12px"
  button-link:
    textColor: "{colors.accent}"
    padding: "0"
  navigation:
    typography: "{typography.label}"
    textColor: "{colors.muted}"
  navigation-current:
    textColor: "{colors.ink}"
  prompt-field:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    padding: "12px 16px"
    width: "100%"
  board-step:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    padding: "20px"
    width: "100%"
  board-step-selected:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent}"
  lesson-name:
    textColor: "{colors.accent}"
    typography: "{typography.lesson}"
  topic-check:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    size: "22px"
    rounded: "{rounded.square}"
---

# Design System: Margin

## Overview

**Swiss typography and ruled lists**

Align topics, nested subjects and question counts on one ruled sheet. Keep the name, Google sign-in and setup in a single narrow column. Show study navigation once setup is complete.

The same alignment carries into a question. The lesson name, prompt and next action share a left edge. The name Margin stands alone in type.

**Key Characteristics:**

- Archivo with tabular numerals
- Fine row dividers and stronger section rules
- A red primary action and a clear active navigation underline

## Colors

### Primary

Use accent red for primary actions, links, focus and progress. Brighter signal red marks the active page. Pale red highlights selected revision steps and missed details. Dark red and green distinguish errors and correct answers.

**The Current Lesson Rule.** Keep the actual lesson name in red above each prompt so the learner can identify the lesson as topics change. Keep the topic and item count together above the progress bar.

### Neutral

Use ink on off-white paper. Reserve white for fields, preview sheets, board steps and text on primary buttons. Muted gray carries supporting text. Light gray separates rows and a paler gray fills selected answers.

## Typography

Archivo Variable sets everything, including the wordmark. Use display for the session title, headline for prompts and title for section headings. Standard page headings use 3.5rem. Let quiz prompts and explanations use the full content width. Keep other paragraphs within 65ch. Place AWS documentation below the feedback actions. Preserve the lesson’s original capitalization. Align quantity and score columns with tabular numerals.

## Layout

Center the main column at 88% of the viewport up to 1080px. Narrow question pages to 900px. Pair revision diagrams with notes in a 1.58:1 grid. Use the small spacing steps inside controls and larger steps between groups.

At 1050px and below, stack lesson names under topics and reduce the session title to 52px. At 900px, move navigation to its own row. At 760px, use 20px gutters, a single column and 36px page headings. Keep the question total and start action above the list.

## Elevation & Depth

Keep the sheet flat. Separate sections with 2px ink rules and rows with 1px dividers. The secondary button uses an inset stroke without a cast shadow.

## Shapes

Use square corners for actions, board steps and multiple selection. Circles distinguish single choices.

## Components

- **Navigation.** Underline the current page with a 4px red line. Keep Practice, Revise and Library in this order.
- **Actions.** Primary buttons stand at least 56px tall and turn ink on hover. The start action drops to 48px on phones. Secondary and text actions keep a 44px minimum target. Show a 2px focus outline with 3px clearance.
- **Confirmations.** Use a centered dialog on off-white paper with a 3px ink top rule. Explain what changes and what stays. Focus Cancel first, name the action on the red button and stack the buttons on phones. Escape cancels and returns focus to the trigger.
- **Topics.** Give the entire topic a full-width bottom rule. Indent categories and subjects with lighter internal rules. Separate expansion from selection. Align counts beside their available total and use the lesson picker's red focus ring.
- **Revision.** Use a native lesson picker under the wrapping label. Outline the active step in red and show its explanation beside the diagram or below it on phones.
- **Motion.** Pointer interactions fade in answers and checks over 120ms. Presses shrink primary actions slightly. Reduced motion removes transforms. Keyboard changes are immediate.

## Do's and Don'ts

- Do keep topic names on the same left edge when expanding categories.
- Do let long lesson names wrap, including in the picker.
- Don't add a graphic mark to Margin.
- Don't rely on red alone to show which topics are selected. Keep the checkmarks.
