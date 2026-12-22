# My Nutrition Recipes

Static-site conversion of DrinkRecipeStudio for a public menu experience.

## What this repo includes

- A landing page at `/` with links to the menu and recipe administration
- Main app pages include a Shell Designz Home link and context-specific navigation;
  slideshow navigation stays in its controls panel.
- A public `/recipe-builder/` introduction with instructions and a link to the
  Access-protected Recipe Builder at `/Christmas/`
- A public, static MyNutrition demo at `/demo/`, with fictional
  catalog data and an editor isolated from the real store APIs
- A public Recipe Builder demo at `/recipe-builder-demo/` with a sample
  Christmas album (25 original recipes in five categories). It has its own
  `demo.js`, `demo.css` and `demo.json`, saves edits only to browser local
  storage, and shows the AI scan, photo and name features disabled for full
  members. It makes no API calls. Keep it outside any Cloudflare Access path;
  it is derived from `/Christmas/`, so production changes are not
  automatically reflected.
- A neon slideshow at `/slideshow/` showing public store data or the
  selected MyNutrition catalog.
- A `/Christmas/` admin page for the separate Christmas catalog
- Recipe Builder can scan recipes, suggest a recipe from a food photo or a
  typed dish name, and lets users review the result before saving.
- Recipe Builder recipe cards can open `/shop/` with the TOP entries of that
  recipe's TOP entries. BOTTOM instructions and recipe names are not passed.
  The shop suggests saved affiliate products from its retailers whose names appear in ingredients.
  Only Amazon links can add matching items to an Amazon cart.
- A `/mynutrition/` menu and `/mynutritionadmin/` editor with store switching
- Recipe Builder and MyNutrition Admin can delete empty categories; move their recipes first and
  use Save to persist the deletion.
- MyNutrition Admin's Flavor profiles panel supports adding, editing, and
  removing the selected store's flavor filters; use Save to persist changes.
- Category filtering and text search
- Recipe Builder and its demo offer a compact category dropdown beside recipe
  search when the album has categories. Search and category filters combine;
  Pick One clears the category filter when showing its selection.
- Mobile-friendly cards with ingredient grouping for TOP/BOTTOM items
- Recipe Builder and its demo have a **Cook** button on recipe cards for cook mode: TOP items as an
  ingredient checklist, BOTTOM items as steps completed one at a time, large
  A−/A+ text sizing, and a screen wake lock where the browser supports it.
  Checkmarks and text size reset when the dialog closes.
- Cook mode is shared code in `shared/cook-mode/` (`cook-mode.js` and `cook-mode.css`), used by
  both Recipe Builder pages. The dialog's **Open full page** link opens `/Christmas/cook/?id=…` or
  `/recipe-builder-demo/cook/?id=…`, which reads the recipe from a same-tab sessionStorage handoff.
  Without a handoff, the demo cook page directs visitors to select a recipe and open its full cook
  page. `/Christmas/cook/` sits behind the `/Christmas/` Cloudflare Access policy; the shared files
  stay public so the demo keeps working.
- Easy deployment to GitHub Pages, Cloudflare Pages, or Netlify

## Run locally

From the project root:

```bash
python -m http.server 8000
```

Then open http://localhost:8000

Open http://localhost:8000/demo/ to try the demo. The website's default
`data.json` contains fictional example recipes and is publicly accessible;
do not publish private recipes in it. Replacing this file does not change the
separately stored API data. The demo reads only its fictional
`/demo/demo.json` and saves edits to browser local storage. Its
Reset demo button removes those saved edits. Store joining, sharing and switching
are not available in the demo; changes do not affect real stores.
If you previously saved demo edits, reset the demo to see updated examples;
resetting discards those saved edits.
The demo has its own catalog and editor scripts, derived from the production
pages; changes to production features are not automatically reflected in it.
The public shop accepts a versioned list of item names via same-origin session
storage and never loads store data or calls a shopping API. The handoff is
consumed when the shop opens. Ingredients cannot be added or edited on the shop
page. A blocked pop-up or unavailable browser storage is reported in Recipe
Builder. The shop suggests saved affiliate products when their names appear as
whole words in an ingredient, ignoring capitalization and simple plural forms.
The most specific matching name is preferred; if several equally specific
products match, choose from the product picks instead. Suggestions can differ
from the recipe and should be checked before purchase. Future
sources such as MyNutrition must select their own ingredients before handing
the list to the shop; TOP and BOTTOM have different meanings in the two apps.
The protected Store Management page edits a global list of product names,
categories, retailers, and product URLs. Affiliate links are pasted in full and
unwrapped on save; each retailer's link template is applied on the shop. The shop
and Store Management group products by retailer, then category (Ingredients,
Kitchen supplies, and, when needed, Uncategorized). Older products without a
category remain Uncategorized until edited. Store Management supports editable
categories; categories with products appear as expandable panels on the public shop.
Original categories can be renamed, while custom categories can also be removed;
their products then become Uncategorized. The original Kitchen supplies category
is excluded from recipe ingredient suggestions; custom categories are eligible.
Save products persists the entire list and categories. Deploy the updated Worker
before deploying the website.
Saving publishes the product list via the
read-only `/api/data/shop/products` endpoint, which includes the retailer list.
Use links to specific product pages, not search pages.
Use **Add starter products** to stage the included examples without replacing
existing links, then select **Save products** to publish them.
KV changes can take time to appear, and simultaneous edits can overwrite each
other. For local testing, serve the site and run `wrangler dev --var LOCAL_DEV_IDENTITY:enabled`
on port 8787 using local KV.
The Recipe Builder editor loads `christmas.json` in local mode. In API mode,
Recipe Builder uses `/api/recipe-builder/`, MyNutrition's menu uses
`/api/mynutrition/inquiry/`, and its editor uses `/api/mynutrition/admin/`.
The inquiry API permits recipe reads but not recipe writes; it still permits
joining and switching stores. The three API prefixes must be protected by the
corresponding Cloudflare Access applications. Deploy the updated Worker before
the updated site. MyNutrition's menu and admin share its stores. Existing
stores are assigned to Recipe Builder; the first MyNutrition
visit creates a separate empty store. Store numbers cannot be joined across apps.
The Christmas (Recipe Builder) album panel has an **Invites** section that only
owners can use to invite viewers by email. Invitees accept or decline from the
same section. Recipe Builder no longer has a Join step. MyNutrition has no
store-number join: **Join** sends an access request that an administrator reviews
before any role is granted. A local browser draft has no shareable API store number.
Its recipe editor does not include image scanning or AI identification.
The home page links to the MyNutrition menu and its separate admin page.
Configure distinct Cloudflare Access policies for `/mynutrition/` and
`/mynutritionadmin/` before publishing. The static pages do not receive Access
identity data; the Worker uses the authenticated identity to load an existing
store or initialize an empty store for a first-time user.
Keep the site-root `christmas.json` and the API repository's `christmas.json`
as import/local-data files only; editing either file does not update the live
KV store. For live API data, use the editor for the relevant app.
Edits in admin dialogs are staged in the page and do not call the API; use the
top-level “Save all to API” button once to submit the complete dataset.
Protect the real admin pages and APIs with Cloudflare Access; do not rely on
the pages themselves for authentication. The exact legacy `/api/data` endpoint
returns HTTP 410 in the updated Worker; its stored data is not deleted. Its
public shop-products and access-request subpaths must remain accessible.

## Search visibility

The public Recipe Builder introduction explains the app without exposing user
recipes or AI tools. The editor and API must remain protected by Cloudflare
Access, so search engines cannot index the editor's private content. Keep
`robots.txt` and `sitemap.xml` available at the site root; the sitemap lists
only the public home and introduction pages. Submit the sitemap in Google
Search Console after deployment. Indexing and search rankings are not guaranteed.

## Deploy to GitHub Pages

Before sharing the demo, configure Cloudflare Access to allow public access to
`/demo/` and its assets. Verify overlapping policies.
Keep the real MyNutrition pages and all private APIs (including `/api/data`)
protected, and test the demo in a signed-out browser.
Allow unauthenticated access to `/shop/`, its assets, and the read-only
`/api/data/shop/products` endpoint as well, and test it
from both the protected Recipe Builder and a signed-out browser. Do not expose
`/api/data` or `/api/christmas` to make the static shop public. Any future
retailer API or affiliate links need their own access and policy review.
The public MyNutrition guide's request form also requires public POST access to
the exact `/api/data/access-requests` route. Keep its listing and removal API
under `/api/store-management/*` protected. The form collects an email address;
it does not send an email or grant access. Review requests in Store Management
and contact people manually. No automated spam protection is included.
The single KV JSON list is eventually consistent; concurrent submissions and
removals can overwrite or restore requests.

The Store Management drink editor previews the selected store's `drinkRecipes`
as a JSON array. Edit or paste an array and choose **Replace store drinks** to
replace those recipes while preserving the store's other data. Recipe IDs must
be unique positive integers, and category IDs must already exist in that store.
Deploy the updated data API Worker first. Ask store users to stop editing during
replacement: a revision check detects changes since preview, but KV updates are
eventually consistent and not atomic.

1. Push this repo to GitHub.
2. In the repository settings, enable GitHub Pages.
3. Choose the `main` branch and the root folder.
4. Point your custom domain to the GitHub Pages DNS records.

## Custom domain notes

This repo is intentionally static so you can connect a custom domain to a static host. For GitHub Pages, use:

- A record or CNAME to the GitHub Pages host
- A `CNAME` file in the repo root if you want the site to bind to a subdomain
