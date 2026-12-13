import { chromium } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
});
try {
  const page = await browser.newPage({ viewport: { width: 810, height: 1440 } });
  await mkdir('.qa/canva', { recursive: true });
  if (args.includes('--inspect')) {
    const report = await readFile('.qa/canva/inspection.json', 'utf8').then(JSON.parse);
    for (const file of Object.keys(report.pages)) {
      const svg = await readFile('canva-source/' + file, 'utf8');
      const boxes = await page.evaluate((source) => {
        const svg = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement;
        document.body.replaceChildren(svg);
        return [...svg.children]
          .filter((node) => node.tagName !== 'defs')
          .map((node) => {
            const { x, y, width, height } = node.getBBox();
            return [x, y, width, height].map(Math.round);
          });
      }, svg);
      await writeFile('.qa/canva/' + file + '.boxes.json', JSON.stringify(boxes));
    }
  } else {
    const plan = await readFile('scripts/layers.json', 'utf8').then(JSON.parse);
    for (const [name, layer] of Object.entries(plan)) {
      if (layer.vector) continue;
      const svg = await readFile('.qa/canva/' + name + '.svg', 'utf8');
      const width = layer.width || layer.crop?.[2] || 810;
      const height = Math.round((width * (layer.crop?.[3] || 1440)) / (layer.crop?.[2] || 810));
      // SVG masks with userSpaceOnUse can depend on the original viewport.
      await page.setViewportSize({ width: 810, height: 1440 });
      await page.setContent(
        '<style>html,body{margin:0}svg{display:block;width:100vw;height:100vh}</style>' +
          svg.replace(/^<\?xml[^>]+>/, ''),
      );
      await page.screenshot({
        path: '.qa/canva/' + name + '.png',
        omitBackground: true,
        timeout: 60000,
      });
      execFileSync(
        'python',
        [
          '-c',
          'from PIL import Image; import json,sys; im=Image.open(sys.argv[1]); x,y,w,h=json.loads(sys.argv[4]); im.crop((x,y,x+w,y+h)).resize((int(sys.argv[5]),int(sys.argv[6])),Image.Resampling.LANCZOS).save(sys.argv[2],quality=int(sys.argv[3]),method=6)',
          '.qa/canva/' + name + '.png',
          'public/assets/' + name + '.webp',
          String(layer.quality || 88),
          JSON.stringify(layer.crop || [0, 0, 810, 1440]),
          String(width),
          String(height),
        ],
        { stdio: 'inherit' },
      );
    }
  }
} finally {
  await browser.close();
}
