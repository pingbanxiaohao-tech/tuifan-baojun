// 双上下文联机探针：两个页面模拟房主/客机，本地交换邀请码/应答码（WebRTC 回环）。
// 验收：连接、客机开火申领→房主扣 Boss 血、客机血条同步、Boss 朝向/目标、
// 小弟同步、队友步态关节交替、倒地救援、断线继续、切关同步、诊断不含码、
// 七关抽查与单机回归无报错。探针≠真机。
import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = {}; const errs = { host: [], guest: [] };
const browser = await puppeteer.launch({ executablePath: '/opt/meta-chromium/chrome', headless: true,
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage', '--no-sandbox',
    '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
    '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e'] });
async function mkPage(tag) {
  const page = await browser.newPage();
  page.on('pageerror', e => errs[tag].push(String(e).slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error') errs[tag].push(m.text().slice(0, 300)); });
  await page.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  await page.setRequestInterception(true);
  page.on('request', req => { const u = new URL(req.url());
    if (u.hostname !== 'example.com') return req.continue();
    const p = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory())
      return req.respond({ status: 404, body: 'nf' });
    req.respond({ status: 200, contentType: MIME[path.extname(p)] || 'application/octet-stream',
      body: fs.readFileSync(p) }); });
  await page.goto('http://example.com/index.html?q=low', { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction('window.__game && window.__coop', { timeout: 60000 });
  return page;
}
const host = await mkPage('host'), guest = await mkPage('guest');
const ev = (page, fn, ...a) => page.evaluate(fn, ...a);

// ---- 邀请码配对（走真实 UI 按钮与文本框）----
await ev(host, () => document.getElementById('btn-coop').click());
await ev(host, () => document.getElementById('mp-host').click());
await host.waitForFunction("document.getElementById('mp-out').value.startsWith('TY1.')", { timeout: 30000 });
const invite = await ev(host, () => document.getElementById('mp-out').value);
R.inviteLen = invite.length; R.invitePrefix = invite.slice(0, 4);
await ev(guest, () => document.getElementById('btn-coop').click());
// 粘贴容错：码前后加微信式文字
await ev(guest, v => { document.getElementById('mp-in').value = '队友发来：\n' + v + '\n（复制上面）'; }, invite);
await ev(guest, () => document.getElementById('mp-join').click());
await guest.waitForFunction("document.getElementById('mp-out').value.startsWith('TY1.')", { timeout: 30000 });
const answer = await ev(guest, () => document.getElementById('mp-out').value);
R.answerLen = answer.length;
await ev(host, v => { document.getElementById('mp-in').value = v; }, answer);
await ev(host, () => document.getElementById('mp-accept').click());
await host.waitForFunction('window.__coop.net.connected', { timeout: 30000 });
await guest.waitForFunction('window.__coop.net.connected', { timeout: 30000 });
R.connected = true;

// ---- 房主开始（第1关）----
await ev(host, () => window.__coop.startHost(1, 1));
await host.waitForFunction('window.__game.G.state==="fight"', { timeout: 90000 });
await guest.waitForFunction('window.__game.G.state==="fight"', { timeout: 90000 });
await sleep(1500);
R.start = await ev(host, () => ({ stage: __game.G.stage, hp: __game.bossState.hp,
  max: __game.bossState.max, weather: __game.weather.type }));
R.guestStart = await ev(guest, () => ({ stage: __game.G.stage, hp: __game.bossState.hp,
  max: __game.bossState.max, weather: __game.weather.type,
  barW: document.getElementById('bossfill').style.width }));
R.weatherSame = R.start.weather === R.guestStart.weather;
R.bossMul16 = R.start.max === Math.round(7680 * 1.6);

// ---- 客机开火命中申领 -> 房主扣血、客机血条只降 ----
const hp0 = R.start.hp;
await ev(guest, () => { const g = __game; g.bossState.entranceT = 0;
  g.G.pos.set(__game.bossState.pos.x, 1.72, __game.bossState.pos.z + 18);
  g.G.yaw = 0; g.G.pitch = 0.22; });
await sleep(400);
for (let i = 0; i < 14; i++) { await ev(guest, () => __game.fire()); await sleep(220); }
await sleep(1200);
R.afterGuestFire = {
  host: await ev(host, () => ({ hp: __game.bossState.hp, recv: __coop.mp.recv,
    target: __coop.mp.bossTarget })),
  guest: await ev(guest, () => ({ hp: __game.bossState.hp, sent: __coop.mp.sent,
    claim: __coop.mp.claim, barW: document.getElementById('bossfill').style.width,
    mateVisible: __coop.mp.mate?.group.visible })),
};
R.guestDamageLanded = R.afterGuestFire.host.hp < hp0 && R.afterGuestFire.host.recv > 0;
R.guestBarSynced = Math.abs(R.afterGuestFire.guest.hp - R.afterGuestFire.host.hp) < 1;

// ---- Boss 朝向/目标切换：客机贴脸输出后目标应切队员（或已是）----
await ev(host, () => { __game.G.pos.set(40, 1.72, 60); }); // 房主跑远
await sleep(3500);
R.target = await ev(host, () => ({ target: __coop.mp.bossTarget, yaw: __game.bossState.yaw,
  bossPos: [__game.bossState.pos.x, __game.bossState.pos.z] }));
R.guestBoss = await ev(guest, () => ({ yaw: __game.bossState.yaw,
  pos: [__game.bossState.pos.x, __game.bossState.pos.z] }));
R.bossYawSynced = Math.abs(R.target.yaw - R.guestBoss.yaw) < 0.35;

// ---- 小弟同步：房主召唤，客机出现同款小弟 ----
await ev(host, () => __game.summonMinions(2));
await sleep(1500);
R.minions = { host: await ev(host, () => __game.minions.filter(m => !m.dead).length),
  guest: await ev(guest, () => __game.minions.filter(m => !m.dead).length) };

// ---- 队友步态：房主移动，客机看队友髋关节交替 ----
await ev(host, async () => { window.__moveIv = setInterval(() => {
  __game.G.pos.x += 0.55; if (__game.G.pos.x > 30) __game.G.pos.x = -30; }, 50); });
const gait = await ev(guest, async () => {
  const P = __coop.mp.mate.parts, s = [];
  for (let i = 0; i < 40; i++) { s.push([P.hipL.rotation.x, P.hipR.rotation.x]);
    await new Promise(r => setTimeout(r, 90)); }
  const amp = a => Math.max(...a) - Math.min(...a);
  let alt = 0; for (let i = 1; i < s.length; i++)
    if (Math.sign(s[i][0] - s[i][1]) !== Math.sign(s[i - 1][0] - s[i - 1][1])) alt++;
  return { hipLAmp: +amp(s.map(x => x[0])).toFixed(3),
    hipRAmp: +amp(s.map(x => x[1])).toFixed(3), alternations: alt,
    matePos: [__coop.mp.mate.group.position.x, __coop.mp.mate.group.position.z] };
});
R.gait = gait;
R.gaitOk = gait.hipLAmp > 0.25 && gait.hipRAmp > 0.25 && gait.alternations >= 2;
await ev(host, () => clearInterval(window.__moveIv));

// ---- 诊断文本不含码 ----
R.diag = await ev(guest, () => { const d = __coop.diagText();
  return { len: d.length, hasCode: /TY1\./.test(d),
    hasCounters: d.includes('客机开火') || d.includes('guest shots'),
    head: d.split('\n').slice(0, 3).join(' | ') }; });

// ---- 倒地救援：客机倒地不重开，房主靠近救援 ----
await ev(guest, () => __game.hurtPlayer(9999));
await sleep(800);
R.downed = { guest: await ev(guest, () => ({ downed: __coop.mp.downed,
    state: __game.G.state, hp: __game.G.hp })),
  host: await ev(host, () => ({ remoteDowned: __coop.mp.remoteDowned, state: __game.G.state })) };
await ev(host, () => { const r = __coop.mp.remote; __game.G.pos.set(r.x + 1.5, 1.72, r.z); });
await sleep(4200);
R.revived = await ev(guest, () => ({ downed: __coop.mp.downed, hp: __game.G.hp,
  state: __game.G.state }));

// ---- 切关同步：房主进第2关，客机跟随且血条不串扰 ----
await ev(host, () => window.__coop.startHost(2, 1));
await host.waitForFunction('__game.G.state==="fight" && __game.G.stage===2', { timeout: 90000 });
await guest.waitForFunction('__game.G.state==="fight" && __game.G.stage===2', { timeout: 90000 });
await sleep(1200);
R.stage2 = { host: await ev(host, () => ({ hp: __game.bossState.hp, max: __game.bossState.max })),
  guest: await ev(guest, () => ({ hp: __game.bossState.hp, max: __game.bossState.max })) };

// ---- 断线继续：客机离开，房主回单机且 Boss 血按比例恢复 ----
const hpBeforeLeave = R.stage2.host.hp;
await ev(guest, () => window.__coop.leave());
await sleep(1500);
R.afterLeave = await ev(host, () => ({ connected: __coop.net.connected,
  state: __game.G.state, hp: __game.bossState.hp, max: __game.bossState.max }));
R.leaveOk = !R.afterLeave.connected && R.afterLeave.state === 'fight' &&
  R.afterLeave.max === 10560 && R.afterLeave.hp <= hpBeforeLeave;

// ---- 七关抽查 + 单机回归（房主单机逐关进战斗开火）----
R.solo = [];
for (let st = 1; st <= 7; st++) {
  await ev(host, s => __game.buildStage(s), st);
  await host.waitForFunction(`__game.G.state==="fight" && __game.G.stage===${st}`, { timeout: 90000 });
  const r = await ev(host, () => { __game.bossState.entranceT = 0;
    __game.G.pos.set(__game.bossState.pos.x, 1.72, __game.bossState.pos.z + 16);
    __game.G.yaw = 0; __game.G.pitch = 0.2; const hp0 = __game.bossState.hp;
    __game.fire(); return { hp0, hp1: __game.bossState.hp, max: __game.bossState.max }; });
  R.solo.push({ stage: st, ...r });
}
R.errs = errs;
fs.mkdirSync(path.join(ROOT, 'shots'), { recursive: true });
await guest.screenshot({ path: path.join(ROOT, 'shots', 'coop-guest.png') });
await host.screenshot({ path: path.join(ROOT, 'shots', 'coop-host.png') });
console.log(JSON.stringify(R, null, 1));
await browser.close();
