# Autonomous Git Commit Rules

1. **Atomic Checkpoints:** Commit immediately after completing each self-contained module (e.g., database schema, finance engine, route planner UI, expense modal), NOT in one massive commit at the end of a phase.
2. **Mandatory Pre-Commit Gate:** Before running `git commit`, always verify `npx tsc --noEmit` passes and `git status` shows zero `.env` or secret files staged. If typechecking fails, fix the errors before committing.
3. **Commit Format:** Use Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`) with a concise, factual summary of what changed.
4. **Strict Safety Bans:** NEVER run `git rebase`, `git push --force`, `git reset --hard`, or `git add .` without first checking `.gitignore`. Only commit to the current feature branch.
