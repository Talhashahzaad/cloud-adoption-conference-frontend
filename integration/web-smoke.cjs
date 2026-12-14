// Optional offline smoke test. Requires Playwright on NODE_PATH and installed Chrome.
// Run after npx expo export --platform all --output-dir dist/verified.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

async function smoke() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 640 }, serviceWorkers: 'block' });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.name));
    const root = path.resolve('dist/verified');
    const origin = 'http://localhost:8799';
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      let file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
      if (file === root) file = path.join(root, 'index.html');
      if (!file.startsWith(root + path.sep)) return route.abort();
      if (!path.extname(file)) file += '.html';
      return fs.existsSync(file) ? route.fulfill({ path: file }) : route.abort();
    });

    const go = route => page.goto(origin + '/' + route);
    const visible = text => page.getByText(text, { exact: true }).filter({ visible: true }).last();
    const check = async text => {
      await visible(text).waitFor();
      console.log('Visible', text);
    };
    const selected = name => page.getByRole('tab', { name, selected: true }).waitFor();
    const session = async role => {
      await page.evaluate(value => {
        localStorage.setItem('cas.session.token', 'offline-fixture');
        localStorage.setItem('cas.session.profile', JSON.stringify({ role: value, name: 'Fixture', id: 1 }));
      }, role);
      await go('');
    };

    await go('');
    await check('Sign In');
    await visible('Sign In').click();
    await check('Enter your email address.');
    await check('Enter your password.');
    await page.locator('input').first().fill('invalid');
    await visible('Sign In').click();
    await check('Enter a valid email address.');
    await visible('Forgot Password?').click();
    await check('Reset Password');
    await visible('Send Reset Instructions').click();
    await check('Please enter your email address');
    await visible('Back to Login').click();
    await check('Sign In');
    await visible('Sign in as Admin').click();
    await check('Sign in to Admin');
    await visible('Sign in as User').click();
    await check('Sign In');
    await visible('Register Now').click();
    await check('Create Account');
    await check('Submit Registration');
    await go('superadmin-dashboard');
    await check('Sign In');

    await session('User');
    await page.getByRole('tab', { name: 'Infographics' }).click();
    await page.waitForURL('**/charts');
    await selected('Infographics');
    await page.reload();
    await selected('Infographics');
    console.log('Infographics selected after navigation and reload');
    for (const role of ['Admin', 'Super Admin']) {
      await session(role);
      await selected('Home');
      await page.getByRole('tab', { name: 'Tools' }).click();
      await selected('Tools');
      console.log(role, 'Tools selected');
    }
    if (errors.length) throw new Error(errors.join(', '));
  } finally {
    await browser.close();
  }
}

smoke().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
