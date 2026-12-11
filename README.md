# agoiabel.com

Portfolio site, built with [Astro](https://astro.build) and published by GitHub Pages.

## Edit

| What | Where |
| --- | --- |
| Name, headline, intro, links, certifications, education | `src/site.config.ts` |
| Work history (home and experience pages) | `src/data/experience.ts` |
| A project page | `src/content/projects/<name>.md` |
| Images for a project | `public/img/<project>/` and reference them as `/img/<project>/file.png` |

Each project has a `status`: `planned` shows its topic and `plan` list with the write-up hidden; `in-progress` or `done` shows the write-up and turns on its skills on the experience page. `draft: true` hides a project completely. `featured: true` puts it on the home page; `order` sets the order.

## Run locally (Docker)

No Node install needed.

```
docker compose up dev
```

Open http://localhost:4321. Edit and save any file; the page reloads. Stop with Ctrl+C.

To see the finished site exactly as GitHub Pages will build it:

```
docker compose --profile preview up preview
```

Open http://localhost:4322. If that build shows no errors, the GitHub deployment will build too.

If changes don't show up after saving, stop and run `docker compose up dev` again.

## Publish (one time)

1. Create a GitHub repository (for example `agoiabel.com` or `<username>.github.io`) and push this folder to its `main` branch.
2. Repository **Settings › Pages › Build and deployment › Source: GitHub Actions**. Every push to `main` now rebuilds the site.
3. At your domain registrar, add DNS records:
   - `A` records for `agoiabel.com` (the apex, often written `@`): `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `CNAME` for `www` pointing to `<username>.github.io`
   - Using Cloudflare? Set these records to **DNS only** (grey cloud) so GitHub can issue the HTTPS certificate.
4. **Settings › Pages › Custom domain**: enter `agoiabel.com`, save, wait for the DNS check, then tick **Enforce HTTPS**.
5. Recommended: verify the domain in your GitHub account settings (**Settings › Pages › Add a domain**), so no one else can claim it on GitHub.

`public/CNAME` already contains `agoiabel.com`. DNS changes can take a few minutes to a few hours.
