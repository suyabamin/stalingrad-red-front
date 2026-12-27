# Vercel Deployment — Same Repository, Separate Web Folder

## Repository rule

Keep the current Godot project and its assets at their existing repository paths. Add the browser application under `web/`. Do not create another Git repository.

## Root Directory configuration

Recommended Vercel Project Root Directory: `web`.

Vercel documentation states that a project rooted in a subdirectory can, by default, access files outside that directory during the build when **Include files outside the root directory in the Build Step** remains enabled. Verify this setting in the actual Vercel project before relying on it.

This allows the web build to read approved repository-root assets if needed. However, only files emitted into the configured output directory are served to visitors.

## Standard Vite settings

- Framework Preset: Vite
- Root Directory: `web`
- Install Command: `npm install` (or `npm ci` when lockfile is committed)
- Build Command: `npm run build`
- Output Directory: `dist`

The final output must contain all required runtime assets under `web/dist`. A build that reads root assets but does not copy required web derivatives into the output is incomplete.

## Asset handling

Prefer explicit, approved derived assets committed under `web/public/assets/`. If using a build-time script to copy from the existing root asset folders:
- use a strict allowlist;
- copy only assets with cleared rights;
- never copy the entire asset directory;
- never modify the source;
- verify output hashes and final bundle contents;
- ensure Vercel includes files outside the root directory.

## Environment variables

Example:
- `VITE_GOOGLE_MAPS_API_KEY` — browser key only, restricted by HTTP referrer and enabled API restrictions.

Never commit `.env`, `.env.local`, service-account credentials, or private API secrets. Provide `.env.example` with placeholders only.

## Deployment workflow

1. Local typecheck and tests.
2. Local production build.
3. Preview deployment only after owner approval.
4. Test preview in real browser.
5. Inspect network requests, asset loading, console errors, map API behaviour, pointer lock, and performance.
6. Production deployment only after explicit owner approval.

## Deployment safety

Muse must not run `vercel deploy`, connect or alter a production project, change DNS, or push commits unless the owner explicitly authorizes that action.

## Monorepo note

One GitHub repository can be connected to a Vercel project whose Root Directory is `web`. A later independent deployment of another folder can be configured as a separate Vercel project if needed; do not create that second project without approval.
