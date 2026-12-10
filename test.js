// Run: node test.js   (fixtures: public EXIF samples from github.com/ianare/exif-samples, plus a generated PNG)
const assert = require('node:assert/strict');
const fs = require('fs'), { execFileSync } = require('child_process');
const CP = require('./lib.js');
const load = f => new Uint8Array(fs.readFileSync(__dirname + '/test-fixtures/' + f));

// GPS and camera details from a real Nikon photo (43°28'2.814"N 11°53'6.456"E)
const gps = load('gps.jpg'), info = CP.read(gps);
assert.ok(Math.abs(info.location.lat - 43.467448) < 1e-5 && Math.abs(info.location.lon - 11.885127) < 1e-5, JSON.stringify(info.location));
assert.equal(info.make, 'NIKON'); assert.equal(info.model, 'COOLPIX P6000');
assert.equal(info.width, 640); assert.equal(info.height, 480);
const f = CP.findings(info);
assert.equal(f[0].label, 'Exact location'); assert.ok(f.some(x => x.label === 'Date and time taken'));

// Stripping removes everything personal, keeps the image data byte-for-byte, and stays a valid JPEG
const clean = CP.strip(gps), after = CP.read(clean);
assert.equal(after.location, undefined); assert.equal(after.make, undefined); assert.deepEqual(after.extras, []);
assert.ok(clean.length < gps.length);
// The main image data (from its start-of-scan marker to the end) must be identical.
const scan = b => { const s = CP.jpegSegments(b).find(x => x.m === 0xDA); return Buffer.from(b.subarray(s.start)); };
assert.ok(scan(clean).equals(scan(gps)), 'compressed image data changed');
fs.writeFileSync('/tmp/clean-gps.jpg', clean);
const py = s => execFileSync('python3', ['-c', s]).toString().trim();
assert.equal(py("from PIL import Image; im=Image.open('/tmp/clean-gps.jpg'); im.load(); print(im.size, len(im.getexif()))"), '(640, 480) 0');

// Rotated photos keep only their orientation so they still display upright
const rot = load('rotated.jpg'); assert.equal(CP.read(rot).orientation, 6);
const rclean = CP.strip(rot); fs.writeFileSync('/tmp/clean-rot.jpg', rclean);
assert.equal(CP.read(rclean).orientation, 6);
assert.equal(py("from PIL import Image; e=Image.open('/tmp/clean-rot.jpg').getexif(); print(dict(e))"), '{274: 6}');

// Canon file: make/model read, then removed
assert.equal(CP.read(load('canon.jpg')).model, 'Canon EOS 40D');
assert.equal(CP.read(CP.strip(load('canon.jpg'))).model, undefined);

// PNG: text notes and eXIf found, then removed; still a valid PNG
const png = load('notes.png'), pinfo = CP.read(png);
assert.equal(pinfo.author, 'Jane Seller'); assert.equal(pinfo.make, 'TestCam'); assert.equal(pinfo.width, 40);
const pclean = CP.strip(png); fs.writeFileSync('/tmp/clean.png', pclean);
assert.deepEqual(CP.read(pclean).extras, []);
assert.equal(py("from PIL import Image; im=Image.open('/tmp/clean.png'); im.load(); print(im.size, im.text)"), '(40, 30) {}');

// Unknown and damaged input is rejected, not crashed on
assert.equal(CP.read(new Uint8Array([1, 2, 3])), null);
assert.throws(() => CP.read(Uint8Array.from([0xFF, 0xD8, 0x00, 0x00, 0, 0])), /Damaged/);

// ZIP: readable by a standard unzip, with correct CRCs
assert.equal(CP.crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
fs.writeFileSync('/tmp/t.zip', CP.zip([{ name: 'a-clean.jpg', bytes: clean }, { name: 'b-clean.png', bytes: pclean }]));
assert.equal(py("import zipfile; z=zipfile.ZipFile('/tmp/t.zip'); print(z.testzip(), z.namelist())"), "None ['a-clean.jpg', 'b-clean.png']");
console.log('all tests pass');
