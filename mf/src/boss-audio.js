// 《推翻暴君》BossAudioManager：七 Boss 专属声音人格层。
// 真实采样（CC0/公有领域，见 assets-src/boss-audio/manifest.json）+ 程序化合成
// （audio-manager.js，标记为临时合成）混合。技能释放瞬间静音：前摇只给蓄力/
// 破风，命中/落地才响（用户既有规则优先）。
// 采样署名：熊吼 NPS & MSU Acoustic Atlas / Jennifer Jerrett（公有领域）；
// 其余 OpenGameArt CC0（rubberduck/bart/Independent.nu）、Kenney CC0、
// Wikimedia 公有领域。老虎无合格真虎啸采样，用野兽咆哮代理+合成，不冒充。
export const BOSS_AUDIO_PROFILES = [
  { stage:1, name:'腊味将军', title:'腊肉屠夫', env:'血肉冷库', breathRate:3.8, stepRate:1.0,
    roar:'beast-monster-01', hurt:'beast-roar-01', move:'chain-01', deathExtra:'chain-02', entrance:'chain-01' },
  { stage:2, name:'咖啡博士', title:'黑烟暴徒', env:'黑烟工业区', breathRate:3.0, stepRate:1.25,
    roar:'beast-roar-02', hurt:'cough-real-01', move:'steam-01', deathExtra:'cup-break-proxy-01', entrance:'steam-02' },
  { stage:3, name:'蛤蟆', title:'腐蚀巨蛙', env:'腐蚀沼泽', breathRate:4.2, stepRate:0.8,
    roar:'frog-real-01', hurt:'frog-croak-alt-01', move:'mud-01', deathExtra:'splash-01', entrance:'splash-02' },
  { stage:4, name:'老虎', title:'丛林猎王', env:'失控野兽园', breathRate:3.4, stepRate:1.15,
    roar:'beast-roar-01', hurt:'beast-roar-02', move:'mud-02', deathExtra:null, entrance:'beast-monster-01' },
  { stage:5, name:'黄色巨熊', title:'冰原巨兽', env:'冰封熊穴', breathRate:4.6, stepRate:0.75,
    roar:'bear-roar-real-01', hurt:'bear-roar-real-01', move:'ice-crack-02', deathExtra:'ice-crack-01', entrance:'ice-crack-01' },
  { stage:6, name:'太阳肥猪独裁者', title:'铁幕统治者', env:'铁幕工业城', breathRate:2.9, stepRate:1.05,
    roar:'beast-monster-01', hurt:'punch-heavy-01', move:'boots-2steps', deathExtra:'metal-01', entrance:'boots-2steps' },
  { stage:7, name:'钢铁沙皇', title:'最终Boss', env:'钢铁王座', breathRate:3.9, stepRate:0.9,
    roar:'beast-monster-01', hurt:'metal-02', move:'metal-03', deathExtra:'metal-01', entrance:'metal-03' },
];
let sampleData = null, loadFailUntil = 0;
async function loadSamples() {
  if (sampleData) return sampleData;
  if (Date.now() < loadFailUntil) return null; // 懒加载失败冷却, 不逐声重试刷请求
  try {
    const m = await import('./boss-samples.js?v=20270101-1209');
    sampleData = m.BOSS_SAMPLES;
  } catch (e) { // 离线/旧版资产 503: 降级纯合成, 不得未捕获拒绝刷屏
    sampleData = null; loadFailUntil = Date.now() + 30000; return null; }
  return sampleData;
}
export function createBossAudio(mgr, opts = {}) {
  if (!opts || typeof opts !== 'object') opts = {};
  const buffers = new Map(); const decoding = new Map(); const decodeFail = new Map();
  let generation = 0; // stopAll/dispose 代际: 待解码采样不得跨结算/回标题/切关迟到响
  const cooldowns = new Map(); const log = [];
  const active = new Set(); const MAX_SAMPLES = 10; // 采样并发上限, 满时抢最旧
  function stopSample(rec, fade = 0.03) {
    if (!active.has(rec)) return; active.delete(rec);
    const ctx = mgr && mgr.ctx;
    try { if (ctx && fade > 0) { rec.g.gain.cancelScheduledValues(ctx.currentTime);
      rec.g.gain.setTargetAtTime(0.0001, ctx.currentTime, fade / 3);
      rec.src.stop(ctx.currentTime + fade + 0.02); }
      else rec.src.stop(); } catch (e) { /* 已停 */ } }
  let spatial = opts.spatial !== false; let voiceVol = 1, attackVol = 1; let disposed = false;
  const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  function cool(key, ms) {
    const t = nowMs(); if ((cooldowns.get(key) || 0) > t) return false;
    cooldowns.set(key, t + ms); return true;
  }
  async function decode(name) {
    if (buffers.has(name)) return buffers.get(name);
    if (decoding.has(name)) return decoding.get(name); // preload 与登场同帧不重复解码同一采样
    if (Date.now() < (decodeFail.get(name) || 0)) return null;
    const ctx = mgr && mgr.ctx; if (!ctx) return null;
    const job = (async () => {
      try {
        const data = await loadSamples(); const b64 = data && data[name];
        if (!b64) return null;
        const bin = atob(b64); const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const buf = await ctx.decodeAudioData(bytes.buffer.slice(0));
        buffers.set(name, buf); return buf;
      } catch (e) { // 解码失败冷却后可重试, 不永久缓存 null 杀掉该采样
        decodeFail.set(name, Date.now() + 30000); return null; }
      finally { decoding.delete(name); }
    })();
    decoding.set(name, job); return job;
  }
  // 空间采样播放：PannerNode 距离衰减+左右定位，spatial 关则直连 boss 总线。
  async function playSample(name, pos, { vol = 0.8, rate = 1, delay = 0, kind = 'voice' } = {}) {
    const ctxRunning = () => mgr && mgr.ctx && mgr.ctx.state === 'running';
    if (disposed || !mgr || !mgr.ctx || !name || mgr.suspendedIntent || !ctxRunning())
      return false; // ctx 外部挂起(中断/未解锁)期不排采样, 防恢复同刻爆发
    const gen = generation;
    const buf = await decode(name);
    if (!buf || disposed || gen !== generation || mgr.suspendedIntent || !ctxRunning())
      return false; // 解码期间已结算/回标题/切关/暂停: 迟到采样不响
    while (active.size >= MAX_SAMPLES) { // 抢占优先停 attack 采样, 不误杀 Boss 吼(voice)
      let victim = null;
      for (const rec of active) if (rec.kind === 'attack') { victim = rec; break; }
      stopSample(victim || active.values().next().value); }
    const ctx = mgr.ctx; const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain();
    // 采样层接子总线节点 (与合成层同口径): 播放中拉 Boss 呼吸咆哮/攻击滑杆
    // 实时跟随, 不再只在起始瞬间乘子音量 (原播放中拉到底采样仍响)。
    // 无子总线时才回退起始乘子音量。毒值有限化, 不进增益/Panner。
    const subBus = mgr.subBuses
      && mgr.subBuses[kind === 'attack' ? 'bossAttack' : 'bossVoice'];
    const fin = (v, lo, hi, d) => { const n = Number(v);
      return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
    g.gain.value = fin(vol, 0, 2, 0.8) * 1.9
      * (subBus ? 1 : (kind === 'attack' ? attackVol : voiceVol)); // 真机无声:采样电平+距离衰减叠加太小,整体抬升
    src.playbackRate.value = fin(rate, 0.25, 4, 1);
    src.connect(g);
    const bus = subBus || (mgr.buses && mgr.buses.boss);
    if (spatial && pos && ctx.createPanner) {
      const p = ctx.createPanner(); p.panningModel = 'equalpower';
      p.distanceModel = 'inverse'; p.refDistance = 14; p.maxDistance = 160; p.rolloffFactor = 0.45;
      const px = fin(pos.x, -400, 400, 0), py = fin(pos.y ?? 1.4, -50, 100, 1.4),
        pz = fin(pos.z, -400, 400, 0);
      if (p.positionX) { p.positionX.value = px; p.positionY.value = py; p.positionZ.value = pz; }
      else if (p.setPosition) p.setPosition(px, py, pz);
      src._panner = p; g.connect(p); p.connect(bus || ctx.destination);
    } else g.connect(bus || ctx.destination);
    const rec = { src, g, kind };
    active.add(rec);
    src.onended = () => { active.delete(rec); for (const n of [src, g]) {
      try { n.disconnect(); } catch (e) { /* 已断开 */ } }
      if (src._panner) { try { src._panner.disconnect(); } catch (e) { /* 已断开 */ } } };
    src.start(ctx.currentTime + (Number.isFinite(Number(delay))
      ? Math.min(15, Math.max(0, Number(delay))) : 0));
    log.push({ name, kind, t: nowMs() }); if (log.length > 80) log.shift();
    return true;
  }
  const prof = (stage) => BOSS_AUDIO_PROFILES[Math.min(7, Math.max(1, stage | 0)) - 1];
  return {
    profiles: BOSS_AUDIO_PROFILES, log,
    setSpatial(v) { spatial = !!v; return spatial; },
    setSubVolumes(arg = {}) {
      if (!arg || typeof arg !== 'object') return { voice: voiceVol, attack: attackVol };
      const { voice, attack } = arg;
      const c01 = (v, prev) => { const n = (typeof v === 'number'
          || (typeof v === 'string' && v.trim() !== '')) ? Number(v) : NaN;
        return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : prev; };
      if (voice !== undefined) voiceVol = c01(voice, voiceVol);
      if (attack !== undefined) attackVol = c01(attack, attackVol);
      return { voice: voiceVol, attack: attackVol };
    },
    stopAll() { generation++; for (const rec of [...active]) stopSample(rec, 0.05); },
    get activeSamples() { return active.size; },
    // 登场：环境让位由集成层调 ambience，低频氛围+专属采样+合成咆哮
    entrance(stage, pos) { if (disposed) return;
      const p = prof(stage);
      playSample(p.entrance, pos, { vol: 0.55, rate: 0.92 });
      playSample(p.roar, pos, { vol: 0.95, rate: stage === 5 ? 0.9 : 0.85, delay: 0.35 });
      if (mgr && mgr.bossRoar) mgr.bossRoar(stage, 'entrance', pos);
    },
    // 呼吸：合成气息层（临时）+ 阶段专属采样点缀，冷却防叠
    breath(stage, pos, enraged = false) { if (disposed) return;
      if (!cool('breath' + stage, enraged ? 1400 : 2200)) return;
      if (mgr && mgr.bossBreath) mgr.bossBreath(stage, pos);
      const p = prof(stage);
      if (stage === 2) playSample('cough-real-01', pos, { vol: 0.4, rate: 1.05, delay: 0.5 });
      if (stage === 3) playSample('frog-real-01', pos, { vol: 0.35, rate: 0.8, delay: 0.4 });
      if (enraged) playSample(p.roar, pos, { vol: 0.45, rate: 1.12, delay: 0.2 });
    },
    // 脚步：脚掌落地事件调用（集成层按步态相位触发），材质采样+合成重步
    step(stage, pos, dist) { if (disposed) return;
      if (!cool('step' + stage, 240)) return;
      if (mgr && mgr.bossStep) mgr.bossStep(stage, pos, dist);
      const p = prof(stage);
      if (stage === 3) playSample('mud-02', pos, { vol: 0.4, kind: 'attack' });
      if (stage === 5) playSample('ice-crack-02', pos, { vol: 0.3, rate: 0.9, kind: 'attack' });
      if (stage === 6 || stage === 7) playSample('boots-step-01', pos, { vol: 0.45, kind: 'attack' });
      if (stage === 1) playSample('chain-02', pos, { vol: 0.28, rate: 0.95, kind: 'attack' });
    },
    // 移动层：身体摩擦/装备/环境材质，低频点缀
    move(stage, pos) { if (disposed) return;
      if (!cool('move' + stage, 2600)) return;
      playSample(prof(stage).move, pos, { vol: 0.32, rate: 0.95 });
    },
    // 前摇：蓄力/破风（释放瞬间不吼）；命中：采样重击+合成招式声
    windup(stage, idx, pos) { if (disposed) return; if (mgr && mgr.bossWindup) mgr.bossWindup(stage, idx, pos); },
    meleeHit(stage, idx, pos) { if (disposed) return;
      if (mgr && mgr.bossMelee) mgr.bossMelee(stage, idx, pos, true); // 合成层 28 招配方各异
      // 采样层逐 Boss 专属材质(原 punch 三采样七 Boss 共用轮换), 招号变调区分四招
      const mat = [['chain-01','chain-02'], ['steam-01','steam-02'], ['splash-01','splash-02'],
        ['ice-crack-02','mud-02'], ['mud-01','ice-crack-01'], ['metal-01','boots-step-01'],
        ['metal-03','metal-02']][Math.min(7, Math.max(1, stage | 0)) - 1];
      playSample(mat[idx % 2], pos, { vol: 0.55, rate: 0.84 + idx * 0.1, kind: 'attack' });
      const punch = ['punch-heavy-01', 'punch-heavy-02', 'punch-kenney-01'];
      playSample(punch[(stage + idx) % 3], pos, { vol: 0.5, rate: 0.8 + stage * 0.04 + idx * 0.05, kind: 'attack' });
    },
    hurt(stage, pos) { if (disposed) return;
      if (!cool('hurt' + stage, 900)) return;
      if (mgr && mgr.bossHurt) mgr.bossHurt(stage, pos);
      playSample(prof(stage).hurt, pos, { vol: stage === 7 ? 1.15 : 0.5, rate: 1.15 });
    },
    enrage(stage, pos) { if (disposed) return;
      if (mgr && mgr.bossEnrage) mgr.bossEnrage(stage, pos);
      playSample(prof(stage).roar, pos, { vol: 1.0, rate: 1.08 });
      if (stage === 2) { playSample('cough-real-01', pos, { vol: 0.6, delay: 0.7 }); playSample('steam-02', pos, { vol: 0.5, delay: 1.1 }); }
      if (stage === 7) playSample('metal-03', pos, { vol: 0.55, delay: 0.6 });
    },
    death(stage, pos) { if (disposed) return;
      if (mgr && mgr.bossDeath) mgr.bossDeath(stage, pos);
      const p = prof(stage);
      playSample(p.roar, pos, { vol: 0.9, rate: 0.72 });
      if (p.deathExtra) playSample(p.deathExtra, pos, { vol: 0.65, delay: 0.9, kind: 'attack' });
      if (stage === 3) playSample('splash-02', pos, { vol: 0.6, delay: 1.4 });
      if (stage === 5) playSample('ice-crack-01', pos, { vol: 0.6, delay: 1.2, rate: 0.85 });
    },
    roar(stage, pos, kind = 'entrance') { if (disposed) return;
      if (mgr && mgr.bossRoar) mgr.bossRoar(stage, kind, pos);
      if (cool('roar' + stage, 3000)) playSample(prof(stage).roar, pos, { vol: 0.85, rate: 0.9 });
    },
    preload(stage) { if (disposed) return; const p = prof(stage); decode(p.roar); decode(p.entrance); decode(p.hurt); decode(p.move); },
    dispose() { disposed = true; generation++; for (const rec of [...active]) stopSample(rec, 0); buffers.clear(); decoding.clear(); cooldowns.clear(); },
    get spatial() { return spatial; },
    get subVolumes() { return { voice: voiceVol, attack: attackVol }; },
  };
}
export default createBossAudio;
