# Publish the free hackathon demo on Render

This deployment publishes Jordy's introduction page and complete simulated workflow. It uses the Hassan / Humain sample profile. Visitors have separate temporary workspaces, and emails and meetings are simulated. No Clerk, MongoDB, Apollo, OpenAI, or Google credentials are needed.

## Recommended: use the included Blueprint

1. Push this project, including `render.yaml`, to a GitHub repository. The repository can be private; give Render access to it. Never push `.env.local` or other secrets.
2. Sign in at [Render](https://dashboard.render.com/).
3. Select **New → Blueprint**, connect the repository, and choose the branch containing these changes.
4. Review the resource: **jordy-hackathon-demo**, a **Free** Node web service in Frankfurt. The Blueprint does not create a paid database or any paid service.
5. Create the Blueprint. Render builds the React bundle, starts the Express server, and checks `/api/health`.
6. Open the service's assigned `https://...onrender.com` URL and select **Explore the demo**.

The assigned URL is the one to share with the judges. Render provides its value automatically to the app through `RENDER_EXTERNAL_URL`; no custom domain is required for this demo. Keep `APP_URL` unset unless you intentionally use a different public origin.

## Manual alternative: New → Web Service

If you connect the repository as a Web Service instead of a Blueprint, explicitly select the **Node** runtime, even though the repository includes a Dockerfile. Use these values:

| Setting             | Value                                                       |
| ------------------- | ----------------------------------------------------------- |
| Runtime             | Node                                                        |
| Instance type       | Free                                                        |
| Node version        | `24`                                                        |
| Build command       | `npm ci --include=dev && npm run build`                     |
| Start command       | `npm start`                                                 |
| Health check        | `/api/health`                                               |
| `NODE_ENV`          | `production`                                                |
| `DEMO_MODE`         | `true`                                                      |
| `ALLOW_PUBLIC_DEMO` | `true`                                                      |
| `COOKIE_SECRET`     | A random secret of at least 32 characters, stored in Render |
| `TRUST_PROXY_HOPS`  | `1`                                                         |

Leave API keys and database configuration unset. Render supplies the port, hostname, HTTPS, and `RENDER_EXTERNAL_URL`. The explicit `--include=dev` flag installs TypeScript and Vite even when `NODE_ENV=production` during the build.

## What to expect on the free tier

Render's free web services sleep after 15 minutes without inbound traffic. Waking the service takes about a minute. Open the app before the presentation and allow it to finish loading. Free service quotas apply; this is a demo deployment rather than an availability commitment.

The demo stores workspaces in memory. A deploy, restart, or sleep/wake cycle can reset visitors' edits to the Hassan / Humain sample data. The demo is designed for fictional information. Its provider adapters simulate actions and do not send emails, create real calendar events, or consume Apollo/OpenAI credits.

## Verify the deployed result

- The landing page loads at the assigned HTTPS URL.
- `/api/health` returns `{"ok":true,"mode":"demo"}`.
- **Explore the demo** shows Hassan at Humain and the Jordan Belfort platform icon.
- A company brief, edited draft, simulated send, and simulated booking work.
- A second private browser window has a separate sample workspace.

## When you're ready for real accounts

Use a separate live deployment, set `DEMO_MODE=false` and `ALLOW_PUBLIC_DEMO=false`, and configure the services described in the main README. The public-demo opt-in never bypasses live-mode requirements. Keep real customer information out of the temporary demo.

References: [Render Express deployments](https://render.com/docs/deploy-node-express-app), [Blueprint configuration](https://render.com/docs/blueprint-spec), [default environment variables](https://render.com/docs/environment-variables), and [free-tier limitations](https://render.com/docs/free).
