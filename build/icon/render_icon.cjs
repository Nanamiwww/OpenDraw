// Render the vector master at native Windows icon sizes. No network or fonts.
// From the repository root: node build/icon/render_icon.cjs
// Optional: --out <isolated build directory> (also writes appicon.png / .ico).
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function main() {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== '--out')) {
    throw new Error('Usage: node build/icon/render_icon.cjs [--out <directory>]');
  }
  const root = args.length ? path.resolve(args[1]) : path.resolve(__dirname, '..');
  const output = path.join(root, 'icon');
  fs.mkdirSync(output, {recursive: true});
  const svg = fs.readFileSync(path.join(__dirname, 'icon.svg'), 'utf8');
  const sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256, 512, 1024];
  const browser = await chromium.launch({channel: 'msedge', headless: true});
  const images = new Map();
  try {
    for (const size of sizes) {
      const page = await browser.newPage({viewport: {width: size, height: size}, deviceScaleFactor: 1});
      await page.route('**/*', route => route.abort());
      await page.setContent('<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block;width:100vw;height:100vh}</style></head><body>' + svg + '</body></html>');
      const png = await page.screenshot({omitBackground: true});
      fs.writeFileSync(path.join(output, `icon_${size}.png`), png);
      images.set(size, png);
      await page.close();
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(root, 'appicon.png'), images.get(256));
  const iconSizes = sizes.filter(size => size <= 256);
  const header = Buffer.alloc(6 + 16 * iconSizes.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(iconSizes.length, 4);
  let offset = header.length;
  iconSizes.forEach((size, index) => {
    const png = images.get(size), pos = 6 + 16 * index;
    header[pos] = header[pos + 1] = size === 256 ? 0 : size;
    header.writeUInt16LE(1, pos + 4);
    header.writeUInt16LE(32, pos + 6);
    header.writeUInt32LE(png.length, pos + 8);
    header.writeUInt32LE(offset, pos + 12);
    offset += png.length;
  });
  fs.writeFileSync(path.join(root, 'appicon.ico'), Buffer.concat([header, ...iconSizes.map(size => images.get(size))]));
  console.log(`Rendered ${sizes.length} PNG sizes and a ${iconSizes.length}-size ICO.`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
