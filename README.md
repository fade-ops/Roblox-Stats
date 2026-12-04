# RBLX Stats

A Roblox public-profile lookup website built for Vercel. Search by Roblox username or numeric user ID. It displays the user's avatar, display name, username, user ID, bio, join date, account age, friends/followers/following counts, and up to six public experiences.

## Run locally

Requires Node.js 18+.

```bash
npm install
npx vercel dev
```

Open the local URL printed by Vercel.

## Deploy to Vercel

1. Create a GitHub repository and upload the contents of this folder.
2. In Vercel, choose **Add New → Project** and import that repository.
3. Keep the default settings and deploy.
4. Your site will be available at a `your-project.vercel.app` address.

The `/api/user` serverless function proxies requests to public Roblox APIs, so the browser does not need to call those endpoints directly.

## Notes

- No Roblox login, password, cookie, or API key is requested.
- Only information exposed by Roblox's public endpoints can be shown.
- Roblox may rate-limit requests or change its public APIs; if that happens, try again later.
- Counts may show as `Private` if Roblox does not return them.
- Public experience listing and thumbnail availability depend on Roblox endpoint responses.
- This project is not affiliated with Roblox Corporation.
