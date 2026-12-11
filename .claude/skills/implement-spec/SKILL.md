---
name: implement-spec
description: Implement one frontend sub-spec from docs/specs/ (e.g. 02_01 or 07_04) - plan it in plan mode, then build, verify and quality-gate it after the user approves. Use whenever the user asks to implement, build or deliver a spec by its number or file name.
argument-hint: <sub-spec number, e.g. 07_04>
---

# /implement-spec - plan, then implement one sub-spec

Input: `$ARGUMENTS`

One run implements **one** sub-spec. Models come from the `opusplan` setting: Opus while in plan mode, Sonnet 5.5
afterwards. Do not add a `model` field to this skill and do not spawn a subagent to plan or implement.

## 1. Resolve the spec
- Accept `NN_nn` (`07_04`, `7_4`, `07.04`) or a file name or path under `docs/specs/`. Zero-pad both parts and glob
  `docs/specs/NN_nn_*.md`. If no input was given, take the number from the user's message.
- Only `NN` given: list that group's sub-specs with their status and ask (AskUserQuestion) which one.
- No match or unreadable input: say why, list the files in `docs/specs/`, ask, and stop until answered.
- Read `docs/implementation/current-status.md`:
  - Row `Done`: say so and ask whether to redo, change or cancel.
  - Row `In progress` or `Blocked`: ask whether to resume it. Resume in the same row, never add a second one.

## 2. Enter plan mode
- Call `EnterPlanMode` (load it with ToolSearch `select:EnterPlanMode,ExitPlanMode` if needed) **before** reading the
  implementation sources, so the planning is done by Opus. If already in plan mode, continue.
- Once in plan mode, if you are not running as an Opus model, tell the user to run `/model opusplan` and wait.
  Continue on the current model only if they say so.
- Edit nothing but the plan file.

## 3. Plan
Read:
- the spec, `current-status.md` and `docs/implementation/deferred-items.md`
- `CLAUDE.md`, the API contract, and the `frontend` skill if the spec touches UI
- the code listed under "Files to touch" and its neighbours, `src/api/generated/` and the MSW handlers
- the design doc or mock only if the spec leaves a screen or a trade-off unclear

Check every item under **Dependencies**: the earlier sub-specs are implemented and the backend types and endpoints
exist in the generated client. Report anything missing as **Blocked**, with the blocker and the unblock step. Never
defer something the spec requires.

Ask the user (AskUserQuestion, with options and a recommendation) about anything ambiguous or conflicting between the
spec, `CLAUDE.md` and the contract. Do not decide it yourself.

The plan must contain:
1. Spec path and scope in two or three sentences.
2. Files to create, change or move, with what goes in each.
3. A table mapping every requirement and acceptance criterion to the code and the test that proves it.
4. Decisions taken (with the user's answers), blocked items, and `D-xx` items delivered or newly deferred.
5. Checks: `npm run typecheck`, `lint`, `test`, `build`, plus `test:browser` if jsdom can't show the behaviour.
6. Out of scope, copied from the spec.

Call `ExitPlanMode` with the plan. Say in one line that choosing **"Yes, and use auto mode"** runs the
implementation without edit prompts (the mode is the user's choice; this skill cannot set it).

If the user rejects or comments, stay in plan mode, revise and submit again. Implement only after approval.

## 4. Implement
1. Add the `In progress` row to `current-status.md` (spec, scope, today's date).
2. Implement the approved plan with its tests, following `CLAUDE.md`.
3. If reality differs from the plan in a way that changes scope, behaviour or a decision, stop and ask. Small
   mechanical differences: carry on and mention them in the report.
4. Run the checks from the plan and fix failures. Never weaken or skip a test to make it pass.
5. Update the ledger: the status row (status, finish date, checks, notes), `deferred-items.md` and
   `completed-items.md`. Keep the row short.

## 5. Quality gate
- If the checks pass and nothing in the spec is blocked, run the `/spec-quality-gate` skill for this spec.
- If the gate reports findings, show them and ask which to fix. After fixes, rerun the checks and the gate.
- If something is blocked, leave the row `In progress` or `Blocked`, skip the gate and say what unblocks it.

## 6. Report
Spec, what was built, check results, gate result, deferred or blocked items, and anything not verified (such as a
run against the real backend). Do not commit or push unless the user asks.
