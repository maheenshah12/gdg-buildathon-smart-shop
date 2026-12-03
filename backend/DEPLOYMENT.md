# Cloud Run deployment runbook

Updated 2026-12-03. Deployment is authorized only in `smart-shop-buildathon`, using the existing event billing association and available event resources. See `DEPLOYMENT_STATUS.md` for actual execution results; instructions below are not deployment evidence. Supabase schema and catalog verification are complete: do not rerun migrations or seed scripts.

## Required configuration and approval

| Value | Required choice |
|---|---|
| Google Cloud project | `smart-shop-buildathon`; existing Devfest buildathon event billing account |
| Region | `asia-south1` |
| Frontend origin | `https://smartshop-livid.vercel.app` |
| Gemini | Developer API; `gemini-3.5-flash-lite`, verified with genuine Urdu audio, native tools and bill images |
| Secrets | Existing Gemini key, Supabase URL, Supabase publishable key, Supabase secret/service-role key |
| Runtime identity | Dedicated `smartshop-runtime` service account; access to only the four specified secrets |
| Build identity | Separate `smartshop-build` service account; Cloud Run Builder role; no application secret access |
| Initial capacity | 1 CPU, 512 MiB RAM, concurrency 2, min instances 0, max instances 2, request-based billing, timeout 120 seconds |

Capacity follows the user-approved initial limits. Concurrency 2 bounds simultaneous media processing. These settings are not a spending cap or load-test result. Builds, Artifact Registry storage, Secret Manager, networking, model API usage and Cloud Run can incur charges. Verify current pricing, billing budget/alerts and allowed maximum spend. Confirm buildathon eligibility, redemption, remaining balance and expiry from the actual grant terms and Billing Credits page. Google AI Plus is not an API quota or Cloud-credit entitlement. No credit coverage is assumed.

Google Cloud CLI 594.0.1 is installed at `D:\gdg-buildathon-smart-shop\backend\.local\cloud-tools\google-cloud-sdk`. Its configuration and credentials are in the original ignored `.local/gcloud-config` directory. `../MANUAL_PUBLISHING.md` has exact new-session PATH/configuration commands. An official archive installer was used and its SHA-256 verified; no system PATH or Git identity was changed. No Docker Desktop is required for source deployment. The existing Dockerfile is used by Cloud Build when deploying this directory. [Source deployment documentation](https://docs.cloud.google.com/run/docs/deploying-source-code).

## Approved administrator setup

Run from `backend` in PowerShell. Replace the placeholders. This block enables services and provisions identities, so **do not execute before approval**. If an identity or secret already exists, inspect/reuse it instead of recreating it.

```powershell
cd D:\gdg-buildathon-smart-shop\backend
$ProjectId = 'smart-shop-buildathon'
$Region = 'asia-south1'
$ServiceName = 'smart-shop-backend'
$FrontendOrigin = 'https://smartshop-livid.vercel.app'
$DeployerMember = 'user:<DEPLOYER_EMAIL>'
$RuntimeAccount = "smartshop-runtime@$ProjectId.iam.gserviceaccount.com"
$BuildAccount = "smartshop-build@$ProjectId.iam.gserviceaccount.com"

gcloud auth login
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com iam.googleapis.com --project $ProjectId
gcloud iam service-accounts create smartshop-runtime --project $ProjectId --display-name='SmartShop runtime'
gcloud iam service-accounts create smartshop-build --project $ProjectId --display-name='SmartShop source builds'

gcloud projects add-iam-policy-binding $ProjectId --member=$DeployerMember --role=roles/run.sourceDeveloper
gcloud projects add-iam-policy-binding $ProjectId --member=$DeployerMember --role=roles/serviceusage.serviceUsageConsumer
gcloud iam service-accounts add-iam-policy-binding $RuntimeAccount --project $ProjectId --member=$DeployerMember --role=roles/iam.serviceAccountUser
gcloud iam service-accounts add-iam-policy-binding $BuildAccount --project $ProjectId --member=$DeployerMember --role=roles/iam.serviceAccountUser
gcloud projects add-iam-policy-binding $ProjectId --member="serviceAccount:$BuildAccount" --role=roles/run.builder
```

These setup commands require an authorized administrator with the corresponding service-enablement/IAM permissions. The deployment principal also needs `run.services.setIamPolicy` to use `--allow-unauthenticated`; an authorized Cloud Run administrator can perform the public-access grant instead. Do not give Editor/Owner to the runtime or build account. The runtime needs no Vertex permissions in Developer API mode. Build and runtime identities are separate. [Build service-account configuration and required roles](https://docs.cloud.google.com/run/docs/configuring/services/build-service-account).

## Store secrets without exposing them

Create these containers once, after approval:

```powershell
$SecretNames = @('smartshop-gemini-key', 'smartshop-supabase-secret', 'smartshop-supabase-publishable', 'smartshop-supabase-url')
foreach ($SecretName in $SecretNames) {
    gcloud secrets create $SecretName --project $ProjectId --replication-policy=automatic
    gcloud secrets add-iam-policy-binding $SecretName --project $ProjectId --member="serviceAccount:$RuntimeAccount" --role=roles/secretmanager.secretAccessor
}
```

In **Secret Manager > each secret > New version**, enter its value from the existing local `.env`. Mapping:

| Secret name | Existing `.env` setting |
|---|---|
| `smartshop-gemini-key` | `GEMINI_API_KEY` |
| `smartshop-supabase-secret` | `SUPABASE_SECRET_KEY` |
| `smartshop-supabase-publishable` | `SUPABASE_PUBLISHABLE_KEY` |
| `smartshop-supabase-url` | `SUPABASE_URL` |

The URL and publishable key are not privileged credentials, but this keeps configuration consistent. Do not put values in CLI arguments, build args, source files, chat, logs or shell history. The deployment below pins version `1` of each secret; substitute the actual enabled version numbers if reusing existing secrets. Never use `latest` without deliberately accepting revision behavior during rotation. [Cloud Run secret configuration](https://docs.cloud.google.com/run/docs/configuring/services/secrets).

## Check upload contents and deploy after approval

The `.gcloudignore` and `.dockerignore` allow only runtime inputs: Dockerfile, build-ignore files, requirements and `app/`. `.env`, all `.local` data and audio recordings, virtual environments, tests, SQL and reports stay out of source upload. Inspect the CLI's actual file list before deployment:

```powershell
gcloud meta list-files-for-upload
```

Stop if that list contains credentials, recordings, `.local`, `.env`, caches or any unexpected file. Then execute the approved deployment:

```powershell
$DeployArgs = @(
    'run', 'deploy', $ServiceName,
    '--source', '.',
    '--project', $ProjectId,
    '--region', $Region,
    '--build-service-account', "projects/$ProjectId/serviceAccounts/$BuildAccount",
    '--service-account', $RuntimeAccount,
    '--no-invoker-iam-check',
    '--port', '8080',
    '--min-instances', '0',
    '--max-instances', '2',
    '--concurrency', '2',
    '--cpu', '1',
    '--memory', '512Mi',
    '--timeout', '120',
    '--cpu-throttling',
    '--set-env-vars', "APP_ENV=production,GEMINI_PROVIDER=developer,GEMINI_MODEL=gemini-3.5-flash-lite,FRONTEND_ORIGINS=$FrontendOrigin,BUSINESS_TIMEZONE=Asia/Karachi,DEFAULT_CURRENCY=PKR",
    '--set-secrets', 'GEMINI_API_KEY=smartshop-gemini-key:1,SUPABASE_SECRET_KEY=smartshop-supabase-secret:1,SUPABASE_PUBLISHABLE_KEY=smartshop-supabase-publishable:1,SUPABASE_URL=smartshop-supabase-url:1'
)
gcloud @DeployArgs
$ServiceUrl = gcloud run services describe $ServiceName --project $ProjectId --region $Region --format='value(status.url)'
```

If the deploying principal lacks the required public-access policy permission, have the authorized project administrator apply the public-service setting. Do not weaken FastAPI authentication or change billing accounts:

```powershell
gcloud run services update $ServiceName --project $ProjectId --region $Region --no-invoker-iam-check
```

The final service disables Cloud Run Invoker IAM checking, as recommended for a public service, after a valid Supabase token was rejected by the platform. See [Google's public-access documentation](https://docs.cloud.google.com/run/docs/authenticating/public). FastAPI remains responsible for validating Supabase tokens. Public reachability is required for browser requests using Supabase tokens; business routes still return 401 without valid application authentication. Organization policy may prohibit public access; resolve that with the authorized administrator rather than bypassing it. CORS is a browser origin policy, not an authentication substitute. Only the frontend's backend URL and Supabase URL/publishable key belong in frontend configuration.

The container runs as UID 10001, binds `0.0.0.0:$PORT`, uses `exec` to pass signals to Uvicorn, includes FFmpeg/ffprobe, and writes only temporary decoded media. Raw uploads are cleaned after processing. Production startup rejects missing essential settings, wildcard/local/HTTP CORS origins and origins containing paths or credentials. [Cloud Run container contract](https://docs.cloud.google.com/run/docs/container-contract).

## Post-deployment evidence

```powershell
Invoke-RestMethod "$ServiceUrl/health"
curl.exe -i "$ServiceUrl/stock"
curl.exe -i -X OPTIONS "$ServiceUrl/voice" -H "Origin: $FrontendOrigin" -H 'Access-Control-Request-Method: POST' -H 'Access-Control-Request-Headers: authorization,content-type'
gcloud run services describe $ServiceName --project $ProjectId --region $Region --format=yaml
```

Expect health 200, unauthenticated stock 401, and the exact allowed-origin CORS header. Use Swagger or the frontend with the existing demo user's token for an authenticated read and an explicitly approved test transaction. Verify a forbidden origin receives no allow-origin header. Do not run the five audio mutation commands again casually; retries must retain their original idempotency keys.

Record successful build ID, image digest, revision, URL, runtime/build identities, pinned secret versions and tested frontend origin. Verify runtime logs contain no credentials or raw transcripts. Check error rate, quota responses, memory, latency and concurrency before raising capacity. Track actual billed SKUs and credit coverage only after real billing records exist.

The local Docker engine remains unused. Two remote Dockerfile builds succeeded, the service started on Cloud Run, and actual deployed checks passed. Source and current image evidence are in CLOUD_RESOURCE_EVIDENCE.json and DEPLOYED_SOURCE_MANIFEST.json. Credit remaining balance/coverage and production load capacity remain unverified. The authorized rollout has now executed; actual resources, revisions, checks and costs limitations are documented in DEPLOYMENT_STATUS.md.

## Current rollout and manual publication

The backend URL is <https://smart-shop-backend-658293569276.asia-south1.run.app>. Current revision `smart-shop-backend-00002-cfj` serves 100% of traffic. See `DEPLOYMENT_STATUS.md` and `../MANUAL_PUBLISHING.md` for actual evidence, manual Git/Vercel/Supabase steps, cost monitoring and optional suspension. Do not rerun setup, builds, migrations or seeding merely to follow the runbook; existing resources should be inspected/reused.
