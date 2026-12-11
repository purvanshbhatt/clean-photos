# Clean Photos

See what your photos reveal and remove it.

**Live:** https://clean-photos.vercel.app

**For:** Marketplace sellers, parents, renters, anyone sending photos taken at home.

## Why it exists

Phone photos carry GPS location, date and device details. Online removers usually upload your photo and re-compress it. Clean Photos does it in the browser, without re-saving the picture, and keeps photos upright.

## Features

- Reads GPS (shown on a map link), date and time, device, serial number, owner and copyright, software, XMP, IPTC and comments
- Lossless cleaning for JPEG and PNG: metadata segments are cut out, the compressed image stays byte-for-byte the same
- Keeps orientation and colour profiles so photos look the same
- Optional resize for listings (1080, 1600, 2048 px)
- Every cleaned copy is re-checked; up to 100 photos downloaded as one zip

## Private by design

Everything runs in your browser. Every page ships a Content-Security-Policy with `connect-src 'none'`, so the browser itself refuses to send anything to a server. You can check it in DevTools under Network. No account, cookies, analytics or ads.

## Run, test, build

```
node test.js     # core logic tests (needs Python with Pillow: pip install pillow)
node build.js    # builds dist/ (BASE=https://your.domain node build.js for your own domain)
cd dist && python3 -m http.server 8000
```

No npm dependencies. `lib.js` holds the logic (tested in `test.js`), `assets/app.js` the interface, `src/` the page markup, and `scaffold.js` generates every page with its SEO tags, sitemap, robots.txt and llms.txt. The build fails if a page breaks the SEO rules (one H1, title of 65 characters or less, description of 160 or less).

## Deploy

Import the repo in Vercel; `vercel.json` already holds the build command, output folder and security headers. On Cloudflare Pages, set build command `node build.js`, output directory `dist`, and copy the headers from `vercel.json` into a `_headers` file.

## Credits

Made by [Purvansh Bhatt](https://purvanshbhatt.github.io/). If it helped you, [buy me a coffee](https://buymeacoffee.com/purvanshbhatt).

Font: self-hosted under the SIL Open Font License (`assets/FONT-LICENSE.txt`). Test fixtures come from [ianare/exif-samples](https://github.com/ianare/exif-samples).

MIT licensed.
