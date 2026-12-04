# Manual Git publication and Vercel handover

Current update: publish the verified Oregon backend URL in the frontend configuration and documentation listed below. The original integration and Google Cloud notes are retained as historical context. Existing untracked presentation reports are separate work; review them before including them in any commit.

The integrated checkout is `D:\gdg-buildathon-smart-shop-integrated`, on local branch `backend-integration`, with remote `https://github.com/maheenshah12/gdg-buildathon-smart-shop.git`. The remote default and only branch observed is `main`. The starting commit is `14a917e5c5d6ca8d8ecf3a0d6eff00518a592b4e`. Vercel's configured production branch and account/plan permissions require project-owner verification.

No files were staged, no commits or pushes were made, no merge/rebase/PR was performed, and no Git identity, hook or template was changed. Existing history and contributor metadata were preserved. No AI author/co-author/contributor metadata was introduced.

## Review and check your own identity

Run these commands yourself in PowerShell:

```powershell
cd D:\gdg-buildathon-smart-shop-integrated
git branch --show-current
git remote -v
git config --get user.name
git config --get user.email
git var GIT_AUTHOR_IDENT
git status --short
git diff --stat
git diff -- .gitignore README.md frontend
git ls-files --others --exclude-standard
git status --ignored --short
```

Use your existing legitimate identity. If it is missing or incorrect, resolve that yourself before committing; none was configured by this task. Review new backend files, public configuration, documentation and tests listed by `git ls-files --others`. `git diff` shows tracked changes only. The credential audit is in `REPOSITORY_AUDIT.json`; it is evidence of the recorded audit, not permission to skip your review.

## Check for newer teammate changes

```powershell
git fetch origin
git log --oneline HEAD..origin/main
git diff --stat HEAD..origin/main
```

If these show new remote changes, inspect and coordinate reconciliation before publishing. Do not discard local work or force-push. Repository history was not rewritten, and no automatic merge/rebase is included here.

## Stage, inspect, commit and publish manually

Only after review and successful checks:

```powershell
git add -- README.md MANUAL_PUBLISHING.md frontend/README.md frontend/.env.example frontend/src/lib/public-config.ts frontend/next.config.ts frontend/tests/integration.test.mjs
git diff --cached --check
git diff --cached --name-only
git diff --cached --stat
git diff --cached
git status --short
git commit --only -m "Use verified Oregon backend" -- README.md MANUAL_PUBLISHING.md frontend/README.md frontend/.env.example frontend/src/lib/public-config.ts frontend/next.config.ts frontend/tests/integration.test.mjs
git push -u origin backend-integration
```

These commands have **not** been executed by the implementation agent. Check that staged files contain no actual `.env`, recordings, token/account files, cloud credentials, installed dependencies or generated output. Environment examples remain safe placeholders; `frontend/src/lib/public-config.ts` contains intentional public configuration only.

After pushing, use GitHub's normal review workflow at <https://github.com/maheenshah12/gdg-buildathon-smart-shop/compare/main...backend-integration>. You create/review/merge any pull request yourself. Respect branch protection and teammate review requirements. The implementation agent did not create a PR or publish this branch. Do not force-push or change existing commit attribution.

## Vercel owner checks after publication

1. In the existing SmartShop Vercel project, verify **Settings → Git → Production Branch**. `main` is the GitHub default/only remote branch observed; the private Vercel setting was not accessible.
2. Confirm the existing project builds the `frontend` root directory with its existing Next.js configuration and npm lockfile. No alternative project or hosting was created.
3. Inspect **Deployments** for the newly published commit SHA. Wait for **Ready**, inspect failed build logs if needed, and compare the displayed source commit with your published commit.
4. Open <https://smartshop-livid.vercel.app/> and verify login, actual dashboard values, a read-only multilingual command, Urdu voice, bill review, suppliers and reorder. In browser Network, verify business requests target `https://smart-shop-backend-us.onrender.com` with Supabase bearer authentication.
5. Public source defaults select the verified backend and Supabase project. No new Vercel environment variables are required. Production ignores all three `NEXT_PUBLIC_*` backend/Supabase overrides and uses the verified Render/project pair. Remove obsolete dashboard overrides when convenient; no values are needed for the production defaults. Alternate settings apply only to local development. Never add Gemini or Supabase server secrets to frontend variables.

The previous Vercel build used Supabase project `bgpsqntapnosbdurrgca`; the verified backend uses `iydbuqrreozrgxlutnnr`. Source configuration now selects the latter for the production Render backend, including when old Vercel Supabase variables differ. The old project's accounts and business data were not migrated or modified. Use an existing account from the verified backend project, such as the dedicated demo account kept privately outside Git.

No new Vercel deployment was initiated by this task. GitHub-connected redeployment depends on the existing project's settings and permissions. If Vercel rejects the commit author, have the project owner inspect the exact error and the Git-provider account linkage/team access. Preserve legitimate authorship; do not impersonate the owner, amend attribution or enable a paid plan automatically. Vercel documents collaboration rules in its [official troubleshooting guide](https://vercel.com/docs/deployments/troubleshoot-project-collaboration). No author restriction was observed yet because publication is reserved to you.

## Supabase email confirmation configuration

Password sign-in, session persistence, logout and tenant isolation were tested with existing accounts. Signup client validation passed without creating another account. New-user email delivery/confirmation was not exercised.

In the verified Supabase project `iydbuqrreozrgxlutnnr`, open **Authentication → URL Configuration**:

- Site URL: `https://smartshop-livid.vercel.app`
- Allowed production redirect: `https://smartshop-livid.vercel.app/`
- Optional local redirects: `http://127.0.0.1:3000/` and `http://localhost:3000/`

The implemented signup uses `emailRedirectTo = window.location.origin + '/'`, and the existing browser client detects the returned session. The callback is the existing root route `/`; there is no invented `/auth/callback` route. Keep the existing email-confirmation policy and verify the project's current email delivery limits/settings. These dashboard settings were not read or changed by the task.

## Historical Google Cloud cost monitoring and optional suspension

The event credits have expired and the current backend is Render. The following preserves the original Cloud Run handover for reference; no historical cloud resources were deleted or reactivated by this migration.

The existing event billing association is verified. The user supplied USD 5 credit and expiry **2026-12-04 08:50 PKT**; remaining balance/expiry were not independently read from the Billing console. Inspect **Billing → the event account → Credits** and **Reports**, filtered to `smart-shop-buildathon`. Review Cloud Run, Cloud Build, Artifact Registry, Secret Manager, source-storage and logging usage. Billing records may lag usage.

There is one Cloud Run service, two deployed revisions, two completed source builds, a regional Artifact Registry repository (observed 459.837 MB), four pinned secret versions and the source-upload bucket/objects. Runtime/build service accounts have no JSON key files. No personal billing or additional project/database was created.

To use the D-drive CLI in a new PowerShell session:

```powershell
$env:CLOUDSDK_CONFIG = 'D:\gdg-buildathon-smart-shop\backend\.local\gcloud-config'
$env:CLOUDSDK_PYTHON = 'D:\gdg-buildathon-smart-shop\backend\.venv\Scripts\python.exe'
$env:PATH = 'D:\gdg-buildathon-smart-shop\backend\.local\cloud-tools\google-cloud-sdk\bin;' + $env:PATH
gcloud version
gcloud config get-value project
gcloud run services describe smart-shop-backend --project=smart-shop-buildathon --region=asia-south1
```

If you decide to suspend serving after the event, the following **manual, optional** command disables new service requests without deleting data or rebuilding the image:

```powershell
gcloud run services update smart-shop-backend --project=smart-shop-buildathon --region=asia-south1 --scaling=0
```

To deliberately restore autoscaling later:

```powershell
gcloud run services update smart-shop-backend --project=smart-shop-buildathon --region=asia-south1 --scaling=auto --min-instances=0 --max-instances=2
```

Neither command was executed. [Google documents zero manual scaling as service disablement](https://docs.cloud.google.com/run/docs/configuring/services/manual-scaling). Persistent images, secrets and source objects can remain chargeable even while serving is disabled. Review and remove unused resources manually only after deciding what must be retained. No automatic deletion, scheduled cleanup, personal payment method or billing-account switch was configured.
