---
name: weight-surgery
description: EXPERIMENTAL. Find and remove a behavioral defect of an open-weights model (LLM / VLM / computer-use agent) by editing its weights directly, without gradients or training ("Weight-Space Programming", MIT CSAIL Nov 2026) — diagnose the failure, locate a direction in activations, prove it is causal, compile it into the weights, evaluate on held-out tasks. Use when asked to "fix a model by editing its weights", "find the weights responsible for X", "remove loops / false success / refusals / a bad habit without fine-tuning", "weight surgery", or to reproduce the MIT experiment-8 style edit on another model.
---

# Weight surgery: remove a defect by editing weights, without training

STATUS: experimental draft, built from a few real runs. Rules marked [evidence] were measured in those runs;
rules marked [prior] come from the literature and are not yet confirmed. Update this file whenever a run teaches something.

## The one-line theory
A defect is removable only if it is an OBSTACLE (a habit that hides an ability the model already has), carried by a
direction the model actually USES to decide. Detecting a direction is cheap; proving it is causal is the whole game.

## Procedure (in this order, each step gates the next)

1. **Diagnose before anything.** Run the unmodified model on ≥150 episodes. Classify every failure with a mechanical
   taxonomy fixed BEFORE reading results (loop, false success, step limit, grounding, other). GO only if one removable
   category is ≥25 % of failures AND gives ≥40 positive examples. A model whose failures are ordinary competence errors
   cannot be fixed this way (MIT: Gemma 3 270M, no gain) — stop and say so.
2. **Freeze splits first.** Tuning set / offline control set / held-out test tasks (prefer unseen task families), written
   to files with a hash before any patch exists. Never read the test split until the final run.
3. **Capture activations by replay, not during the run.** Serve with a fast engine (vLLM) for rollouts; afterwards rebuild
   the exact model input of each step and prefill it in transformers with hooks (residual + mlp output, last prefill token,
   all layers). Prove fidelity: token count equal to the serving engine, and messages equal to the real agent loop (test
   the harness's edge cases — retries, image eviction). [evidence]
   - Replay only what the target needs first (e.g. the terminal step and the 2 before it for a "done" decision): 7× faster. [evidence]
4. **Locate.** Per layer, diff-of-means u = mean(h|pos) − mean(h|neg). Score by AUROC of ⟨h,u⟩ with cross-validation
   GROUPED BY TASK (never split steps of one task across folds). ALWAYS report trivial baselines next to it (step index,
   context length): a "loop" direction scored 0.95 while step index alone scored 0.89. [evidence] Prefer contrastive
   negatives matched on task and step position over "everything else".
5. **Prove causality with steering BEFORE touching weights.** Ablate the direction at inference (h ← h − α(h·u)u), then
   let the model GENERATE (same sampling as production, including thinking) k≥4 times per context and measure the
   BEHAVIOR (repeat rate, P(choose tool X)), on positives AND on healthy contexts. Teacher-forced log-prob of the logged
   action is NOT a valid proxy. [evidence]
   - If no steering setting reduces the defect ≥50 % relative while healthy behavior drops ≤5 pts, the direction is a
     marker, not a lever: do not edit weights; try another direction family or stop. [evidence: 0.8B loops, AUROC 0.89
     but all-layer ablation moved repeat rate only 95.8 %→93.8 %]
6. **Compile into weights.** Exact equivalent of ablating at every layer and position = orthogonalize every matrix that
   WRITES to the residual stream: embed_tokens, attention out projections (o_proj / linear-attention out_proj), mlp
   down_proj: W' = W − α u(uᵀW) on the output side. A hook at block output only is NOT equivalent (the MLP sees the
   un-ablated attention write). [evidence: math checked by two agents] Then sparsify (top-k columns of down_proj, fewest
   layers) and check the patched model reproduces the steered behavior within ±5 pts.
7. **Evaluate honestly.** Never validate on tasks selected BECAUSE they failed: on Holo-4B/OSWorld, tasks that ended in false success in pass 1 did so only 42 % of the time in an unpatched pass 2 (regression to the mean) — an in-sample "patched vs pass-1" comparison would fake a ~58-point effect. Compare both arms on fresh samples of a task set fixed before patching. [evidence]
    Serve the patched checkpoint like the original; paired comparison on held-out tasks; bootstrap
   CI by task; a RANDOM-direction control editing the same number of weights; report regressions on easy tasks.

## Defect-specific notes
- **Loops** (repeated identical action): diffuse, many causes; on Holo-3.1-0.8B the loop direction was detectable
  (AUROC 0.89 vs 0.72 baseline) but not causal by ablation, steering, matched pairs or negative addition (3 rounds). [evidence]
- **False success** (agent declares done when not): a single discrete decision — better candidate. In thinking models the
  decision is formed DURING the reasoning: after the recorded reasoning, P(answer) is ~1 for both true and false
  completions, so probe/steer at the last prefill token and measure with full regeneration. [evidence: Holo-3.1-4B]
- Binary decisions (refusal-like) are the documented success case for single-direction ablation (Arditi et al. 2024). [prior]

## Operational rules (learned the hard way)
- Record the model id in every run's metadata; a tmux server started earlier silently dropped the model environment variable and a "4B"
  run was the 0.8B. [evidence]
- Sampling parameters of the replay/steering harness must match the serving engine exactly (vLLM inherited top_k=20
  from generation_config; a pilot without it was invalid). [evidence]
- Shared GPU: the production rollout server is untouchable; research jobs pause on a latency flag file. Measure what
  actually slows production before blaming a job (pausing the research job did not restore latency). [evidence]
- In containers, `nproc` can report all host cores (96) while the CPU quota is ~10: PyTorch then starts ~130 threads per process and several research jobs thrash the CPU (GPU at 3 % utilization, 1.4 tok/s). Set OMP/MKL threads and torch.set_num_threads to 2 per job. [evidence]
- Always dose-sweep before rejecting a direction (α up to the point where healthy behavior breaks): express α relative to the RESIDUAL norm at that layer (diff-of-means norms can be half of it): on Holo-4B, additions of 0.25-0.5 × the residual norm changed the generated text but not the decision — a sign of a robust decision, not of a too-weak dose. [evidence]
- Budget forward passes explicitly (MIT used 10/25/50); log each batch.
- Never `pkill -f <pattern>` on a host running agents: their argv contains their briefs, and a pattern like the rollout script name kills the agent too. Kill by PID filtered on the interpreter path. [evidence]
- Unattended fleets: stopping an agent session in your orchestration tool may not stop its underlying process; a respawn under the same name/folder can create two researchers writing the same files. Use new names and folders, one owner per folder (an OWNER.md). [evidence]
- A worker that asks a blocking question stalls forever in an unattended fleet: forbid blocking questions in the brief. [evidence]

## Outputs to produce
REPORT.md with: diagnosis table, frozen split hashes, direction AUROC vs baselines, steering table (defect metric and
health per setting), patch spec (layers, α, k, % of weights modified), held-out result with CI, random control, limits.

## Credits

Method from "Weight-Space Programming" (MIT CSAIL, Nov 2026); single-direction ablation after Arditi et al. 2024 ("Refusal in language models is mediated by a single direction").
