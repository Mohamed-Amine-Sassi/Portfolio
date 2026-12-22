// Prints scripts/cv.html to public/Mohamed-Amine-Sassi-CV.pdf. Run `npm run cv` after changing it.
// The file is public: no phone number in it.
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
await page.goto(new URL('cv.html', import.meta.url).href);
await page.pdf({ path: 'public/Mohamed-Amine-Sassi-CV.pdf', preferCSSPageSize: true, tagged: true });
await browser.close();
