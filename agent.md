# Git Workflow Guidelines (3-Person Team)

This document contains guidelines and instructions for our 3-person team (and any AI agents helping us) to collaborate safely and push code to GitHub.

---

## 📌 Roles & Workflow Overview

To prevent code overwrites, conflict chaos, and broken builds:
- **`main`** is our production/stable branch. Direct pushes to `main` are **strictly prohibited**.
- All work must be done on **Feature Branches** and merged via **Pull Requests (PRs)**.
- At least **1 team member must review and approve** a PR before it can be merged into `main`.

---

## 🌿 Branching Strategy

Always use descriptive prefixes for branch names:
- ✨ **Features**: `feat/feature-name` (e.g., `feat/auth-integration`)
- 🐛 **Bug Fixes**: `fix/bug-name` (e.g., `fix/navbar-mobile-leak`)
- ⚙️ **Chores/Config**: `chore/chore-name` (e.g., `chore/tsconfig-update`)

---

## 🔄 Step-by-Step Git Operations

Follow these steps for every new task:

### 1. Sync Your Local Repository
Before starting any new work, make sure your local `main` branch is fully up to date.
```bash
# Switch to main branch
git checkout main

# Pull the latest changes from GitHub
git pull origin main
```

### 2. Create a Feature Branch
Create and switch to your feature branch based on the updated `main`.
```bash
git checkout -b feat/your-feature-name
```

### 3. Develop & Stage Changes
Make your changes locally. Run tests and verify the code builds before staging.
```bash
# Check modified files
git status

# Stage specific files (avoid using git add . blindly)
git add src/components/MyComponent.tsx
```

### 4. Commit Changes
Write clean, descriptive commit messages adhering to the **Conventional Commits** standard:
```bash
git commit -m "feat: implement user registration form"
```
*Prefixes:* `feat:`, `fix:`, `chore:`, `docs:`, `style:`, `refactor:`, `test:`

### 5. Keep in Sync while Developing
If another team member merged their branch to `main` while you were working, pull those changes into your branch to resolve conflicts early.
```bash
git fetch origin
git merge origin/main
# OR: git rebase origin/main
```

### 6. Push and Create a Pull Request (PR)
Push your branch to the remote repository.
```bash
git push -u origin feat/your-feature-name
```
Then, go to GitHub and create a Pull Request against `main`. 

---

## 🔍 Pull Request (PR) & Review Process

> [!NOTE]
> Since we are a 3-person team, having at least **1 approval** is required. The third person can be tagged for visibility.

### PR Description Template:
When creating a PR, include:
- **Summary**: Brief explanation of the changes and why they are needed.
- **Testing**: How did you verify the changes work?
- **Impacted Areas**: Any potential side-effects?

---

## 🛠️ Handling Merge Conflicts

If GitHub reports a conflict:
1. Fetch latest remote changes: `git fetch origin`
2. Merge main into your branch: `git merge origin/main`
3. Open conflict files and resolve them (look for `<<<<<<<`, `=======`, `>>>>>>>`).
4. Re-run builds and tests: `npm run build` or `npm run dev`.
5. Stage the resolved files: `git add <resolved-file>`
6. Commit: `git commit -m "chore: resolve merge conflicts with main"`
7. Push to your branch.

---

## 🤖 Directives for AI Coding Agents

When an AI Agent is operating on this codebase, the agent **MUST**:
1. Check the current branch before modifying files using `git branch` or `git status`.
2. **Never** attempt to commit or push directly to `main`.
3. Create a branch named `agent/task-description` if performing work that needs pushing.
4. Run validation checks (e.g., `npm run build` or lint checks) to ensure the code builds successfully before committing.
5. Create a descriptive commit message following Conventional Commits.
6. Provide a summary of modified files and git actions in its final response.
