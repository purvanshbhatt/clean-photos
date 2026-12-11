// Builds the site into dist/. Run: node build.js   (BASE=https://your.domain node build.js)
const fs = require('fs'), path = require('path');
const { build } = require('./scaffold.js');
const TOOL = fs.readFileSync(path.join(__dirname, 'src/tool.html'), 'utf8');

const MORE = `<section class="sec"><div class="wrap">
  <h2>What your photos carry without you knowing</h2>
  <p class="lede">Phones save hidden details inside every photo: where it was taken, when, and on what device. Some big platforms remove them when you upload, but email attachments, file transfers, forums and many smaller sites pass the file on as it is.</p>
  <table class="compare"><thead><tr><th></th><th>Clean Photos</th><th>Typical online metadata remover</th></tr></thead><tbody>
    <tr><td>Your photos are uploaded</td><td>Never; cleaned on your device</td><td>Usually, to their server</td></tr>
    <tr><td>Picture quality</td><td>Unchanged: details removed without re-saving</td><td>Often re-compressed</td></tr>
    <tr><td>Photos stay upright</td><td>Yes, rotation is kept</td><td>Sometimes come out sideways</td></tr>
    <tr><td>Shows what was in the file</td><td>Location on a map, device, date, serial</td><td>Rarely</td></tr>
    <tr><td>Many photos at once</td><td>Up to 100, downloaded as one zip</td><td>Often one at a time</td></tr>
  </tbody></table>
</div></section>
<section class="sec"><div class="wrap">
  <h2>Three steps</h2>
  <ol class="steps">
    <li><h3>Drop your photos</h3><p>From your phone or computer, many at once. Nothing is uploaded.</p></li>
    <li><h3>See what they give away</h3><p>Exact location, date and time, device and serial number, shown in plain words.</p></li>
    <li><h3>Download clean copies</h3><p>Same quality, or resized for listings. Each copy is checked again before you download it.</p></li>
  </ol>
</div></section>
<section class="sec"><div class="wrap"><h2>Questions</h2><div class="prose">{{FAQ}}</div></div></section>`;

const FAQ = [
  ['Are my photos uploaded?', 'No. They are read and cleaned in your browser, and the page is not allowed to send anything over the network. You can check it in your browser\'s developer tools.'],
  ['What exactly is removed?', 'Location (GPS), date and time, phone or camera model, serial numbers, owner and copyright names, editing software, XMP and IPTC data, and comments. Colour profiles are kept so colours look the same.'],
  ['Will the quality drop?', 'Not in Same quality mode: the hidden details are cut out of the file without re-saving the picture. Resize for listings re-saves at the size you choose.'],
  ['Does it work with iPhone HEIC photos?', 'Only in browsers that can open HEIC, such as Safari. Otherwise, share the photo from your iPhone as JPEG ("Most Compatible") first.'],
  ['Does it remove what\'s visible in the photo?', 'No. Street signs, house numbers and reflections are part of the picture. Check for those yourself before you post.'],
  ['Is it free?', 'Yes, with no account, no limits and no watermark. It is funded by people who buy the author a coffee.'],
];
// Page-specific answers, so each landing page answers its own search on its own (and isn't a near-copy of the home page).
const ANSWERS = {
  'remove-location-from-photo': `<section class="sec"><div class="wrap"><div class="prose">
  <h2>How do I remove the location from a photo?</h2>
  <p>Drop the photo here. Clean Photos shows the spot where it was taken on a map, then saves a copy with the location and other hidden details removed. The picture itself isn't re-saved, so the quality is identical. Nothing is uploaded; it all happens in your browser.</p>
  <h2>On your phone</h2>
  <ul>
    <li><strong>iPhone:</strong> when sharing, tap Options at the top of the share sheet and turn off Location. That covers one share; the photo in your library keeps it.</li>
    <li><strong>Stop recording it:</strong> turn off location for the Camera app (iPhone: Settings, Privacy, Location Services, Camera; Android: the location tags setting in your camera app). New photos won't carry it.</li>
  </ul>
  <h2>When does location get shared without you knowing?</h2>
  <p>Big social apps such as Facebook and Instagram remove location when they process an upload. The risk is everywhere a file is passed on as it is: email attachments, cloud-drive links, AirDrop and messaging apps when you send a photo as a file or at original quality, forums and smaller listing sites. Clean the photo before it goes through any of those.</p>
</div></div></section>`,
  'marketplace-photos': `<section class="sec"><div class="wrap"><div class="prose">
  <h2>Can marketplace photos show where I live?</h2>
  <p>They can. A photo taken at home on a phone usually records the exact spot where it was taken. Some listing sites remove that when they process an upload, but a photo you email or send as a file to a buyer, or post on a smaller site or forum, can still carry your home's coordinates. Removing it first takes seconds.</p>
  <h2>Prepare a whole listing at once</h2>
  <ol>
    <li>Choose "Resize for listings" above and drop in up to 100 photos.</li>
    <li>Pick a size. 1600 pixels on the longest side stays sharp on phones and laptops while keeping files small enough to upload quickly.</li>
    <li>Download one zip of clean, resized photos, with location, date and phone details removed.</li>
  </ol>
  <p>Also check what's in the frame: house numbers, mail with your address, the view from a window and car number plates can give away as much as the hidden data.</p>
</div></div></section>`,
  'exif-viewer': `<section class="sec"><div class="wrap"><div class="prose">
  <h2>What information is hidden in a photo?</h2>
  <p>Most phone and camera photos carry EXIF data: details saved alongside the picture that you can't see when you look at it. Drop a photo above to see everything yours holds, with the location shown on a map.</p>
  <table class="compare"><thead><tr><th>Detail</th><th>What it reveals</th></tr></thead><tbody>
    <tr><td>GPS location</td><td>The exact spot where it was taken, often to within a few metres</td></tr>
    <tr><td>Date and time</td><td>When it was taken, to the second</td></tr>
    <tr><td>Phone or camera model</td><td>The device you own</td></tr>
    <tr><td>Serial numbers</td><td>On some cameras, a number that links every photo to one device</td></tr>
    <tr><td>Software</td><td>The app used to edit it</td></tr>
    <tr><td>Embedded preview</td><td>A small copy saved inside the file, which can still show the uncropped original after you crop</td></tr>
  </tbody></table>
  <p>Orientation is the one detail worth keeping, because it makes the photo display the right way up. Clean Photos keeps it and removes the rest.</p>
</div></div></section>`,
};

const page = (slug, nav, preset, title, desc, h1, lede, faq = FAQ) => ({ slug, nav, preset, title, desc, faq,
  body: TOOL.replace('{{H1}}', h1).replace('{{LEDE}}', lede) + (ANSWERS[slug] || '') + MORE });

build({
  root: __dirname, name: 'Clean Photos', slug: 'clean-photos', themeColor: '#5f3dc4', category: 'MultimediaApplication',
  scripts: ['lib.js', 'assets/sample.js', 'assets/app.js'],
  logo: '<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><rect x="2" y="5" width="24" height="19" rx="4" fill="#5f3dc4"/><circle cx="10" cy="12" r="2.6" fill="#fff"/><path d="M5 21l6-5 4 3 3-2 5 4" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M22 2c-2.2 0-4 1.7-4 3.9C18 9 22 12 22 12s4-3 4-6.1C26 3.7 24.2 2 22 2z" fill="#e03131" stroke="#fff" stroke-width="1.2"/></svg>',
  llms: 'Clean Photos shows what a photo reveals (GPS location, date and time, device, serial number, owner name) and removes it in the browser without uploading the photo. JPEG and PNG are cleaned losslessly with rotation kept; photos can also be resized for marketplace listings, and many can be downloaded as one zip.',
  privacy: 'Photos are read from your device into the page and the clean copies are created there too.',
  pages: [
    page('', 'Clean photos', 'keep', 'Remove Location and EXIF Data From Photos | Clean Photos',
      'See what your photos reveal (exact location, date, phone, serial number) and remove it in your browser. No upload, same quality, many photos at once. Free.',
      'Your photos say where you live. Take that out.', 'Phone photos carry the exact spot they were taken, the date and the device. See what yours give away and download clean copies, without uploading a thing.'),
    page('remove-location-from-photo', 'Remove location', 'keep', 'Remove Location From a Photo Before You Share It | Clean Photos',
      'Remove GPS location from photos before you email, send or post them. Works on iPhone, Android and computer photos, in your browser. No upload, free.',
      'Remove the location from a photo', 'Before you send a photo of your home, your kids or your car, take out the GPS coordinates hidden inside it. It takes seconds and the photo never leaves your device.'),
    page('marketplace-photos', 'For sellers', 'resize', 'Photos for Marketplace Listings, Location Removed | Clean Photos',
      'Selling on Facebook Marketplace, Craigslist, eBay or OfferUp? Remove your home location from listing photos and resize them for fast uploads. Free, no upload.',
      'Listing photos without your home address in them', 'Photos you take at home can carry your home\'s exact location. Clean them and resize them for listings in one go, before they go anywhere.',
      [['Don\'t marketplaces remove location already?', 'Several large ones do when you upload through their apps, but not every site does, and photos you send buyers by email or message may keep it. Cleaning first means it never leaves your phone.'], ...FAQ]),
    page('exif-viewer', 'Photo info viewer', 'keep', 'EXIF Viewer: See What Your Photo Reveals | Clean Photos',
      'Free EXIF viewer: see a photo\'s GPS location on a map, date taken, phone model and serial number, then remove them. Runs in your browser, nothing uploaded.',
      'See what\'s hidden in a photo', 'Drop any photo to see its location on a map, when it was taken, and the phone or camera it came from. Then remove it all with one click.'),
  ],
});
