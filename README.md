# sandeshjung.com.np

Portfolio and blog, built with Astro and React.

```sh
npm install
npm run dev      # rebuilds the search index, then starts the dev server
npm run build    # type-checks and writes dist/
npm run sync     # pulls new posts from Medium into src/data/posts.json
```

- **Copy** lives in `src/data/site.ts`. The search index is built from it, so edits show up in search too.
- **Search** (`src/lib/search.ts`) runs in the browser: BM25 plus static word vectors, merged with reciprocal rank fusion.
- **Word vectors** in `public/model/` are [potion-base-4M](https://huggingface.co/minishlab/potion-base-4M) (MIT), quantised to int8 by `scripts/prepare-model.ts`.
- **Star map** positions come from `scripts/build-index.ts` (UMAP over passage vectors). Each constellation is one job, project or article.
- **Photos** are listed in `src/data/photos.ts`. Put originals in `photography/` (not committed, since some carry GPS data) and run `npm run photos` to grade them and strip metadata.
- **Motion** runs off one clock in `src/lib/motion.ts`. It respects the visitor's reduced-motion setting and the pause button in the header.
- **Deploys** run from `.github/workflows/deploy.yml`. In the repository settings, Pages must use "GitHub Actions" as its source.

## Chat

The chatbot (bottom right) answers only from this site. The browser finds the passages, then a Cloudflare Worker (`worker/chat.ts`, free plan, Workers AI) writes the answer. If the worker is missing, rate-limited or out of its free daily allowance, the chat quotes the closest passage instead.

```sh
npx wrangler login                  # once, opens the browser
npm run chat:deploy                 # prints the worker's address
gh variable set CHAT_URL --body "https://sandesh-chat.<you>.workers.dev"
```

For local use, put `PUBLIC_CHAT_URL=<address>` in `.env`. The worker reads passages from the live site, so deploy the site first.

### "What is Sandesh working on now?"

The answer lives in `public/working-on.json`. On the 1st and 15th, `.github/workflows/working-on.yml` finds the repository with the most recent commits, private ones included, writes a general description and opens a pull request. Merging publishes it. It needs these repository secrets:

- `ACTIVITY_TOKEN`: fine-grained GitHub token for your own repositories, Contents read-only
- `CF_ACCOUNT_ID` and `CF_API_TOKEN`: Cloudflare token with Workers AI access
- `SKIP_REPOS` (optional): comma-separated repositories to never describe

Also allow GitHub Actions to create pull requests under Settings → Actions → General. Pull requests here are public, so a proposed text is visible before it is merged.
