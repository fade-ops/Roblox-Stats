# RBLX Stats Deluxe

A redesigned Roblox analytics dashboard with player lookup and a game explorer.

## Features
- Search Roblox users by username or numeric user ID
- Avatar, display name, bio, join date, account age and profile link
- Friends, followers and following counts (when public)
- Public experiences created by a player
- Search public Roblox experiences by name or universe ID
- Game details: visits, active players, favorites, likes/dislikes when Roblox exposes them, max players, genre, description and creator
- Responsive layout, animated background, hover effects, tabs and loading/error states

## Deploy to Vercel
1. Upload **all files and folders** in this ZIP to the root of your GitHub repository. Keep the `api` folder.
2. In Vercel, import or redeploy that repository.
3. Set Framework Preset to **Other**, Root Directory to `./`.
4. Leave Build Command and Output Directory empty, then deploy.

The Roblox API calls run in serverless functions under `/api`, not directly in the browser. No Roblox password, cookie, login or API key is needed.

Roblox may rate-limit requests or change public endpoints. Some stats may be unavailable for certain games. This is an unofficial fan-made tool and is not affiliated with Roblox Corporation.
