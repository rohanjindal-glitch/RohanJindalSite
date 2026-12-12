# Rohan Jindal — personal site

Plain HTML, CSS and JS. Live at https://www.rohanjindal.in

## Update content
- Blog posts: `content/posts.js` (add a new block at the top)
- Photos: put the image in `images/`, then add a line in `content/photos.js`
- Book and chapters: `content/book.js`
- Links, intro text: `content/site.js`

Commit and push. Vercel runs `node build.js`, which creates a separate page for
every post (with its own title, description and link preview), plus
`sitemap.xml` and `robots.txt`. Each post lives at `/blog/<slug>`.

## Preview locally
```
node build.js
npx http-server dist -p 4173 -e html
```
