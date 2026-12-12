# Rohan Jindal — personal site

Live at https://www.rohanjindal.in

## Easiest: the admin panel
Go to https://www.rohanjindal.in/admin and sign in with your GitHub access token.
Write or edit posts, upload photos, change captions, then click Publish.
The site updates about a minute later.

## Where things live
- Blog posts: `content/posts/<address>.md` — one file per post. The file name becomes the
  web address (`/blog/<address>`). Title, date, teaser and cover photo go in the header at the top.
  Add `draft: true` to the header to hide a post.
- Gallery photos: drop them in `images/gallery/`. They appear automatically.
  Order and captions are in `content/gallery.yml`.
- Post photos: `images/posts/`
- Book: `content/book.js`. Links and intro text: `content/site.js`

## What happens on every push
Vercel runs `npm run build` (`build.mjs`), which:
- checks every post and stops with a clear message if something is wrong (the live site stays as it was)
- creates a page per post, `sitemap.xml` and `robots.txt`
- resizes and compresses all images
- creates an Instagram story image per post — see https://www.rohanjindal.in/stories

## Preview locally
```
npm install
npm run build
npx http-server dist -p 4173 -e html
```
