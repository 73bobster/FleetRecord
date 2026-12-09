// A password-reset email link must land on "Choose a new password" and STAY there, not open the dashboard.
// Reproduces the real order of events: the library saves the session from the link first, and announces PASSWORD_RECOVERY a moment later.
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
const url = process.argv[2] || '#access_token=a.b.c&refresh_token=r&type=recovery&expires_in=3600';
const main = process.argv[3] || '../main.js';
const dom = new JSDOM(readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<script[\s\S]*?<\/script>/g, ''), { url: `https://app.test/${url}`, pretendToBeVisual: true });
const { window } = dom;
Object.assign(globalThis, { window, document: window.document, location: window.location, history: window.history, localStorage: window.localStorage, __FM_TEST__: true });
window.__FM_TEST__ = true;
const session = { access_token: 'a.b.c', user: { id: 'u1', email: 'someone@example.test' } };
let listener = null; let appOpened = false;
const client = {
  auth: {
    onAuthStateChange(cb) { listener = cb; setTimeout(() => cb('PASSWORD_RECOVERY', session), 0); return { data: { subscription: { unsubscribe() {} } } }; },
    getSession: async () => ({ data: { session }, error: null }),   // the session is already saved from the link
    updateUser: async () => ({ error: null }),
  },
  from() { appOpened = true; throw new Error('the app tried to load data'); },
  rpc() { appOpened = true; throw new Error('the app tried to load data'); },
};
const M = await import(main);
await M.boot(client);
await new Promise((r) => setTimeout(r, 300));
const h1 = document.querySelector('#app h1')?.textContent || '';
let bad = 0; const ok = (c, m) => { if (!c) { console.error('FAIL:', m); bad++; } };
ok(h1 === 'Choose a new password', `shows "Choose a new password" (saw: "${h1}")`);
ok(!appOpened, 'did not start loading the app underneath');
console.log(bad ? 'recovery link: FAILED' : 'recovery link: passed');
process.exit(bad ? 1 : 0);
