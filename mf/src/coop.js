// 《推翻暴君》多文件版双人联机传输层：WebRTC 点对点、邀请码配对、一键诊断。
// 协议与旧版/diag 诊断版一致：明文 TY1. 码（安卓/iOS/电脑互通）、可靠通道走
// 关键事件、不可靠状态通道走 pos/snap 快照（旧 iOS 兜底可靠通道）。
// 本模块只管连接/UI/诊断文本；战斗判定在 game.js（房主权威）。

export const ICE_SERVERS = [
  { urls: 'stun:stun.miwifi.com:3478' }, { urls: 'stun:stun.qq.com:3478' },
  { urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
]; // 公共 STUN 打洞（含国内可达），无游戏服务器

function b64u(buf) {
  let s = ''; new Uint8Array(buf).forEach(b => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  const s = atob(str), a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a;
}
export async function encodeSDP(desc) {
  // iOS 兼容：统一明文 TY1 码。压缩码 TY1Z 需解码端 iOS16.4+ DecompressionStream，
  // 老 iOS 解不开；明文码约 1000 字，复制粘贴不受影响。
  return 'TY1.' + b64u(new TextEncoder().encode(JSON.stringify({ t: desc.type, s: desc.sdp })));
}
function validDesc(o, T) { // 码内描述毒值: 类型只认 offer/answer, sdp 须为有界字符串
  if (!o || (o.t !== 'offer' && o.t !== 'answer') ||
      typeof o.s !== 'string' || !o.s || o.s.length > 16384)
    throw new Error(T('邀请码不完整，重新复制', 'Code incomplete, copy it again'));
  return { type: o.t, sdp: o.s };
}
export async function decodeSDP(code, T = (zh) => zh) {
  // 容忍微信等 App 在码前后加的文字/换行：从整段文本里提取码本体
  const found = String(code || '').match(/TY1Z?\.[A-Za-z0-9_\-]+/);
  if (!found) throw new Error(T('没找到邀请码，请确认复制完整', 'No invite code found, copy the full code'));
  // 合法码约 1~3KB: 超长粘贴/毒码直接拒, 不进解码/解压耗内存
  if (found[0].length > 16384)
    throw new Error(T('邀请码不完整，重新复制', 'Code incomplete, copy it again'));
  const m = found[0].match(/^TY1(Z)?\.(.+)$/);
  let bytes;
  try { bytes = unb64u(m[2]); }
  catch { throw new Error(T('邀请码不完整，重新复制', 'Code incomplete, copy it again')); }
  if (m[1]) { // 旧版压缩码：能解则解，老 iOS 解不了给明确提示
    if (!window.DecompressionStream)
      throw new Error(T('这是旧版压缩码，本机系统太旧解不开：请队友更新游戏后重新生成邀请码',
        'Old compressed code: ask your teammate to update the game and create a new code'));
    try {
      const ds = new DecompressionStream('deflate-raw');
      // 解压上限: 小压缩包可膨胀成巨型文本(解压炸弹), 超 64KB 截断拒绝
      const reader = new Blob([bytes]).stream().pipeThrough(ds).getReader();
      const dec = new TextDecoder(); let txt = '', total = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break;
        total += value.length;
        if (total > 65536) { try { await reader.cancel(); } catch {}
          throw new Error('too big'); }
        txt += dec.decode(value, { stream:true }); }
      txt += dec.decode();
      return validDesc(JSON.parse(txt), T);
    } catch { throw new Error(T('邀请码解不开，请队友重新生成', 'Cannot read this code, ask your teammate to create a new one')); }
  }
  try { return validDesc(JSON.parse(new TextDecoder().decode(bytes)), T); }
  catch { throw new Error(T('邀请码不完整，重新复制', 'Code incomplete, copy it again')); }
}
function waitIce(pc) {
  return new Promise(res => {
    // iOS/慢网络：等公网候选（srflx）出现再生成码，否则异地连不上；
    // 完整收集 / srflx 后 1 秒 / 7 秒超时三者先到为准，不无限等。
    let done = false, srflx = false, grace = null;
    const fin = () => {
      if (done) return; done = true; clearTimeout(to); clearTimeout(grace);
      res(!srflx && !/typ srflx/.test(pc.localDescription?.sdp || ''));
    };
    const to = setTimeout(fin, 7000);
    if (pc.iceGatheringState === 'complete') return fin();
    pc.onicecandidate = ev => {
      if (ev.candidate && /typ srflx/.test(ev.candidate.candidate || '')) {
        srflx = true; if (!grace) grace = setTimeout(fin, 1000);
      }
      if (!ev.candidate) fin();
    };
    pc.onicegatheringstatechange = () => {
      if (pc.iceGatheringState === 'complete') fin();
    };
  });
}

// 一键诊断文本：格式与 diag 诊断版一致，不读邀请码/应答码，不含连接凭据。
export function buildDiagText(info, T = (zh) => zh) {
  const v = (x, fb = '-') => (x == null || x === '' ? fb : x);
  const role = info.role === 'host' ? T('房主', 'Host')
    : info.role === 'guest' ? T('客机（队员）', 'Guest') : T('未选择', 'Not chosen');
  return [
    T('《推翻暴君》联机诊断', 'OVERTHROW THE TYRANTS co-op diagnostic'),
    T('时间：', 'Time: ') + new Date().toLocaleString(),
    T('角色：', 'Role: ') + role,
    T('当前关卡：', 'Stage: ') + v(info.stageText),
    T('战斗状态：', 'Battle: ') + (info.started ? T('已开始', 'started') : T('未开始', 'not started')) +
      T(' / 游玩中：', ' / playing: ') + (info.playing ? T('是', 'yes') : T('否', 'no')),
    T('连接状态：', 'Connected: ') + (info.connected ? T('已连接', 'yes') : T('未连接', 'no')),
    'PeerConnection: ' + v(info.pcState) + ' / ICE: ' + v(info.iceState) +
      ' / signaling: ' + v(info.sigState),
    'DataChannel: ' + v(info.dcState) + ' / state channel: ' + v(info.dcStateState),
    T('顶部判定计数：', 'Top judgement counter: ') + v(info.topCounter),
    T('判定计数明细：房主收到伤害申领 ', 'Counters: host claims received ') + (info.recv || 0) +
      T('；客机开火 ', '; guest shots ') + (info.sent || 0) +
      T('；客机命中申领 ', '; guest hit claims ') + (info.claim || 0),
    'Boss HP: ' + v(info.bossHp),
    T('延迟：', 'Ping: ') + (info.ping != null ? info.ping + 'ms' : T('未测', 'n/a')) +
      T('；Boss目标：', '; Boss target: ') +
      (info.bossTarget ? (info.bossTarget === 'guest' ? T('队员', 'guest') : T('房主', 'host')) : '-'),
    T('玩家生命：', 'Player HP: ') + v(info.hp) +
      T('；队友生命：', '; teammate HP: ') + v(info.mateHp),
    T('设备/浏览器：', 'Device/browser: ') + navigator.userAgent,
    'platform: ' + v(navigator.platform) + ' / language: ' + v(navigator.language) +
      ' / online: ' + navigator.onLine,
    'screen: ' + screen.width + 'x' + screen.height +
      ' / viewport: ' + innerWidth + 'x' + innerHeight +
      ' / DPR: ' + v(devicePixelRatio) + ' / touch points: ' + v(navigator.maxTouchPoints),
    T('页面：', 'Page: ') + location.protocol + '//' + location.host + location.pathname,
    T('说明：本诊断不含邀请码、应答码或其他连接凭据。',
      'Note: no invite/answer codes or connection credentials included.'),
  ].join('\n');
}

export class CoopNet {
  // hooks: onMessage(m), onState(stateText, connected), onDisconnect(reason)
  constructor(hooks = {}) {
    this.hooks = hooks;
    this.role = null; this.pc = null; this.dc = null; this.dcState = null;
    this.connected = false; this.ping = null; this.noSrflx = false;
    this._discT = null; this._connT = null;
    this._gen = 0; this._discFired = false; // 会话代际: 旧 pc/dc 事件不杀新会话
  }
  _fireDisconnect(reason) { // 同一会话只通知一次(connection+ice failed 常双发)
    if (this._discFired) return; this._discFired = true;
    this.hooks.onDisconnect?.(reason); }
  _newPC(T) {
    this.close(false); this._discFired = false;
    if (!window.RTCPeerConnection)
      throw new Error(T('当前浏览器不支持联机：请用 Safari 打开本页再试（不要在微信里打开）',
        'This browser cannot do co-op: open this page in Safari'));
    const pc = new RTCPeerConnection({
      iceServers: ICE_SERVERS, bundlePolicy: 'max-bundle', rtcpMuxPolicy: 'require',
    });
    this.pc = pc;
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return; // 旧会话事件不处理
      if (pc.connectionState === 'failed') {
        const was = this.connected;
        this.close(false);
        this._fireDisconnect(was ? 'lost' : 'failed');
      } else if (pc.connectionState === 'disconnected' && this.connected) {
        this.hooks.onState?.('unstable', true);
        clearTimeout(this._discT);
        this._discT = setTimeout(() => { // 10s 瞬断宽限(切 WiFi/流量), 超时才判定线
          if (this.pc === pc && pc.connectionState !== 'connected') {
            this.close(false); this._fireDisconnect('lost');
          }
        }, 10000);
      } else if (pc.connectionState === 'connected') {
        clearTimeout(this._discT); clearTimeout(this._connT);
        if (this.connected) this.hooks.onState?.('connected', true);
      }
    };
    pc.oniceconnectionstatechange = () => {
      if (this.pc !== pc) return;
      if (pc.iceConnectionState === 'failed' && !this.connected) {
        this.close(false); this._fireDisconnect('failed');
      } else if (pc.iceConnectionState === 'disconnected' && this.connected) {
        this.hooks.onState?.('unstable', true);
        clearTimeout(this._discT);
        this._discT = setTimeout(() => {
          if (this.pc === pc && pc.iceConnectionState !== 'connected' &&
              pc.iceConnectionState !== 'completed') {
            this.close(false); this._fireDisconnect('lost');
          }
        }, 10000);
      } else if (pc.iceConnectionState === 'connected' ||
                 pc.iceConnectionState === 'completed') clearTimeout(this._discT);
    };
    pc.ondatachannel = ev => {
      if (this.pc !== pc) return;
      if (ev.channel.label === 'state') this._wire(ev.channel, true);
      else this._wire(ev.channel, false);
    };
    return pc;
  }
  _wire(dc, isState) {
    if (isState) {
      this.dcState = dc;
      dc.onmessage = ev => { if (this.dcState !== dc) return;
        try { this.hooks.onMessage?.(JSON.parse(ev.data)); } catch {} };
      return;
    }
    this.dc = dc;
    dc.onopen = () => {
      if (this.dc !== dc) return; // 旧通道迟到 open 不冒充新会话已连接
      this.connected = true; clearTimeout(this._connT);
      this.hooks.onState?.('connected', true);
    };
    dc.onclose = () => {
      if (this.dc !== dc) return; // 旧通道迟到 close 不杀新会话
      if (this.connected) { this.close(false); this._fireDisconnect('lost'); } // 通道关闭=断线(主动离开先发 leave 消息)
    };
    dc.onmessage = ev => { if (this.dc !== dc) return;
      try { this.hooks.onMessage?.(JSON.parse(ev.data)); } catch {} };
  }
  async createInvite(T = (zh) => zh) {
    // 已连接时误点建房/加入/确认(诊断面板同屏可达)不得静默杀掉现有会话:
    // 此前 _newPC 直接关旧 pc 且不发断线通知, 游戏层 started 残留,
    // 新会话连上后房主点开始被"已在联机战斗中"挡死, 只能整页刷新。
    if (this.connected)
      throw new Error(T('已连接：先点「断开联机」再重新建房',
        'Already connected: disconnect first to create a new room'));
    let pc, gen;
    try {
      pc = this._newPC(T); this.role = 'host'; gen = this._gen;
      this.hooks.onState?.('role', false); // 游戏层同步角色, 旧角色不残留判 teardown
      this._wire(pc.createDataChannel('game'), false); // 可靠有序：开火/救援等关键事件不丢包
      try { this._wire(pc.createDataChannel('state', { ordered: false, maxRetransmits: 0 }), true); }
      catch { try { this._wire(pc.createDataChannel('state'), true); } catch {} } // iOS 老版本兜底
      await pc.setLocalDescription(await pc.createOffer());
      this.noSrflx = await waitIce(pc);
    } catch (e) {
      if (gen !== undefined && gen !== this._gen) return null; // 已被新会话/离开取代
      this.role = null; throw e;
    }
    if (gen !== this._gen || this.pc !== pc) return null; // 过期生成不返回死码
    return encodeSDP(pc.localDescription);
  }
  async joinInvite(code, T = (zh) => zh) {
    if (this.connected)
      throw new Error(T('已连接：先点「断开联机」再加入新房间',
        'Already connected: disconnect first to join a new room'));
    // 先解码验类型再建 pc: 粘错码不杀已有会话, 应答码不能当邀请码用
    const desc = await decodeSDP(code, T);
    if (desc.type !== 'offer')
      throw new Error(T('这是应答码不是邀请码：队员粘贴房主的邀请码点「加入房间」',
        'That is an answer code, not an invite code'));
    let pc, gen;
    try {
      pc = this._newPC(T); this.role = 'guest'; gen = this._gen;
      this.hooks.onState?.('role', false);
      await pc.setRemoteDescription(desc);
      await pc.setLocalDescription(await pc.createAnswer());
      this.noSrflx = await waitIce(pc);
    } catch (e) {
      if (gen !== undefined && gen !== this._gen) return null;
      this.role = null; throw e;
    }
    if (gen !== this._gen || this.pc !== pc) return null;
    return encodeSDP(pc.localDescription);
  }
  async acceptAnswer(code, T = (zh) => zh) {
    if (this._acceptBusy) // 并发双确认: 第二次在解码期穿过 remoteDescription 检查双消费
      throw new Error(T('已确认过应答码，等待连接；连不上请重新「创建房间」发新邀请码',
        'Answer already confirmed; if it does not connect, create a new invite'));
    this._acceptBusy = true;
    try { return await this._acceptAnswerInner(code, T); }
    finally { this._acceptBusy = false; }
  }
  async _acceptAnswerInner(code, T = (zh) => zh) {
    if (this.connected)
      throw new Error(T('已连接：不用再确认，先点「断开联机」再重连',
        'Already connected: no need to confirm again'));
    if (!this.pc || this.role !== 'host')
      throw new Error(T('先创建房间生成邀请码', 'Create a room first'));
    if (this.pc.remoteDescription) // 邀请码已被应答消费: 二次确认只会抛英文 InvalidState
      throw new Error(T('已确认过应答码，等待连接；连不上请重新「创建房间」发新邀请码',
        'Answer already confirmed; if it does not connect, create a new invite'));
    const desc = await decodeSDP(code, T);
    if (desc.type !== 'answer')
      throw new Error(T('这是邀请码不是应答码：房主粘贴队员发回的应答码点「确认连接」',
        'That is an invite code, not an answer code'));
    const pc = this.pc, gen = this._gen;
    try { await pc.setRemoteDescription(desc); }
    catch (e) { if (gen !== this._gen || this.pc !== pc) return null; throw e; }
    if (gen !== this._gen || this.pc !== pc) return null;
    clearTimeout(this._connT);
    this._connT = setTimeout(() => {
      if (this.pc === pc && !this.connected) this.hooks.onState?.('slow', false);
    }, 15000);
  }
  send(o) {
    // 状态快照走不可靠通道不堵开火事件；其余走可靠通道
    const ch = ((o.t === 'pos' || o.t === 'snap') &&
      this.dcState?.readyState === 'open') ? this.dcState : this.dc;
    if (ch?.readyState === 'open') { try { ch.send(JSON.stringify(o)); } catch {} }
  }
  close(notify = true) {
    this._gen++; // 在途生成/旧事件全部过期
    clearTimeout(this._discT); clearTimeout(this._connT);
    const was = this.connected;
    this.connected = false;
    try { this.dcState?.close(); } catch {} this.dcState = null;
    try { this.dc?.close(); } catch {} this.dc = null;
    try { this.pc?.close(); } catch {} this.pc = null;
    this.role = null; this.ping = null;
    if (notify && was) this._fireDisconnect('closed');
  }
  diagFields() {
    return {
      role: this.role, connected: this.connected, ping: this.ping,
      pcState: this.pc?.connectionState, iceState: this.pc?.iceConnectionState,
      sigState: this.pc?.signalingState,
      dcState: this.dc?.readyState, dcStateState: this.dcState?.readyState,
    };
  }
}

// 联机面板 DOM（邀请码/应答码/一键诊断/顶部状态条/战斗诊断浮钮）。
// hooks: T(zh,en), net, onHostStart(), onLeave(), getDiagText(), hint(s)
export function createCoopPanel(hooks) {
  const { T, net } = hooks;
  const css = document.createElement('style');
  css.textContent =
    '#mp{position:fixed;inset:0;height:100dvh;z-index:70;display:none;align-items:center;justify-content:center;' +
    'background:radial-gradient(ellipse at 50% 30%,rgba(42,20,16,.96),rgba(10,7,5,.97) 70%);color:#f5ead2;' +
    'font-family:system-ui,"PingFang SC",sans-serif;padding:10px;box-sizing:border-box}' +
    '#mp .panel{width:min(680px,97vw);max-height:96dvh;overflow:auto;border:1px solid #c99d4a;' +
    'background:linear-gradient(160deg,#1c130b,#0d0906);padding:16px 20px;text-align:center;' +
    'clip-path:polygon(18px 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%,0 18px);' +
    'box-shadow:0 0 40px rgba(180,30,20,.25)}' +
    '#mp h2{color:#ffda7a;margin:2px 0 4px;letter-spacing:.3em;font-size:24px;text-shadow:0 2px 0 #7a1f1f}' +
    '#mp .sub{color:#c8a86a;font-size:12px;letter-spacing:.2em;margin-bottom:8px}' +
    '#mp p{color:#e8dcc0;font-size:13.5px;line-height:1.65;text-align:left;margin:8px 0}' +
    '#mp p b{color:#ffcc33}' +
    '#mp textarea{width:100%;height:64px;font-size:16px;background:#120c07;color:#ffe9b0;' +
    'border:1px dashed #c99d4a;font:600 13px/1.5 ui-monospace,monospace;padding:8px;box-sizing:border-box;word-break:break-all}' +
    '#mp textarea:focus{outline:1px solid #ffcc33}' +
    '#mp button{border:1px solid #c99d4a;background:linear-gradient(145deg,#7a1f1f,#4a1212);' +
    'color:#ffe9b0;padding:11px 24px;margin:6px 4px 0;font:inherit;font-weight:900;letter-spacing:.15em;cursor:pointer;' +
    'clip-path:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px)}' +
    '#mp button:active{transform:scale(.96)}' +
    '#mp .ghost{background:linear-gradient(145deg,#2a2118,#171008)}' +
    '#mp .st{color:#ffcc33;font-weight:900;letter-spacing:.1em;min-height:22px;margin:6px 0}' +
    '#mp .st.on{color:#9fe8b8}' +
    '@keyframes mpPulse{0%,100%{opacity:1}50%{opacity:.35}}' +
    '#mp .dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#ffcc33;' +
    'margin-right:7px;animation:mpPulse 1.1s infinite}' +
    '#mp .dot.on{background:#5fe88a;animation:none}' +
    '#mp-mate{display:none;border:1px solid #c99d4a;background:linear-gradient(145deg,#241708,#120c05);' +
    'padding:10px 14px;margin:10px auto;max-width:420px;text-align:left}' +
    '#mp-mate b{color:#ffda7a}#mp-mate span{color:#c8b890;font-size:12.5px}' +
    '#mp-status{position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:65;display:none;' +
    'background:rgba(20,12,6,.88);color:#ffda7a;border:1px solid #c99d4a;' +
    'padding:4px 14px;font-size:13px;font-weight:700;pointer-events:none;letter-spacing:.08em;white-space:nowrap}' +
    '#mp-diag-float{position:fixed;top:42px;left:50%;transform:translateX(-50%);z-index:66;display:none;' +
    'background:rgba(20,12,6,.88);color:#ffda7a;border:1px solid #c99d4a;padding:3px 12px;' +
    'font-size:13px;font-weight:700;letter-spacing:.08em;cursor:pointer}' +
    '@media (max-height:500px){#mp h2{font-size:19px}#mp textarea{height:48px}' +
    '#mp p{font-size:12px;line-height:1.5}#mp .panel{padding:10px 14px}}';
  document.head.appendChild(css);
  const panel = document.createElement('div'); panel.id = 'mp';
  panel.innerHTML =
    '<div class="panel"><h2 id="mp-title"></h2>' +
    '<div class="sub" id="mp-sub"></div>' +
    '<p id="mp-intro"></p>' +
    '<div class="st" id="mp-st"></div>' +
    '<div id="mp-mate"></div>' +
    '<textarea id="mp-out" readonly></textarea>' +
    '<div><button id="mp-host"></button>' +
    '<button id="mp-copy" class="ghost"></button></div>' +
    '<textarea id="mp-in"></textarea>' +
    '<div><button id="mp-join"></button>' +
    '<button id="mp-accept"></button>' +
    '<button id="mp-start" style="display:none"></button></div>' +
    '<div><button id="mp-diag" class="ghost"></button>' +
    '<button id="mp-leave" class="ghost"></button>' +
    '<button id="mp-close" class="ghost"></button></div>' +
    '<div id="mp-diag-box" style="display:none">' +
    '<textarea id="mp-diag-out" readonly style="height:150px"></textarea>' +
    '<div class="st" id="mp-diag-msg" style="font-size:12.5px"></div>' +
    '<button id="mp-diag-copy"></button></div>' +
    '</div>';
  document.body.appendChild(panel);
  const statusEl = document.createElement('div'); statusEl.id = 'mp-status';
  document.body.appendChild(statusEl);
  const diagFloat = document.createElement('button'); diagFloat.id = 'mp-diag-float';
  document.body.appendChild(diagFloat);
  const $ = id => document.getElementById(id);
  // 面板只建一次: 静态文案抽出来, 切语言时 refreshLang 重刷(T 读当前语言)
  let api = null;
  const renderStatic = () => {
    $('mp-title').textContent = T('邀请码联机', 'Invite-Code Co-op');
    $('mp-sub').textContent = T('双 人 合 作 · 共 讨 暴 君', 'TWO-PLAYER CO-OP');
    $('mp-intro').innerHTML = T('<b>房主</b>：点「创建房间」生成邀请码发给队友；队友把应答码发回后粘贴到下面，点「确认连接」，连上后点「开始联机战斗」。<br>' +
      '<b>队员</b>：把房主的邀请码粘贴到下面，点「加入房间」生成应答码发回房主，等房主开始。<br>' +
      '<b>断线重连</b>：战斗中断线后 5 分钟内，房主重新「创建房间」发新邀请码、队员重新「加入房间」发回应答码，即可中途恢复本关（位置/血量/弹药/Boss 血量保留）。',
      '<b>Host</b>: create a room, send the invite code; paste the answer code back, confirm, then start.<br>' +
      '<b>Guest</b>: paste the invite code, join, send the answer code back, wait for the host.<br>' +
      '<b>Reconnect</b>: if you disconnect mid-battle, within 5 minutes the host creates a new invite and the guest rejoins with a new answer code to resume the stage (position/HP/ammo/Boss HP kept).');
    $('mp-out').placeholder = T('这里生成邀请码/应答码', 'Invite/answer code appears here');
    $('mp-host').textContent = T('创建房间', 'Create Room');
    $('mp-copy').textContent = T('复制上面的码', 'Copy Code');
    $('mp-in').placeholder = T('粘贴队友发来的码（邀请码或应答码）', 'Paste the code from your teammate');
    $('mp-join').textContent = T('加入房间', 'Join Room');
    $('mp-accept').textContent = T('确认连接', 'Confirm');
    $('mp-start').textContent = T('开始联机战斗', 'Start Co-op Battle');
    $('mp-diag').textContent = T('一键诊断', 'Diagnostic');
    $('mp-leave').textContent = T('断开联机', 'Disconnect');
    $('mp-close').textContent = T('关闭', 'Close');
    $('mp-diag-copy').textContent = T('复制诊断文本', 'Copy Diagnostic');
    diagFloat.textContent = T('诊断', 'Diag');
    if (api?._lastStatus) api.setStatus(api._lastStatus[0], api._lastStatus[1]);
  };
  renderStatic();
  api = {
    panel, statusEl, diagFloat, refreshLang: renderStatic,
    open() { panel.style.display = 'flex';
      panel.querySelector('.panel').scrollTop = 0; }, // 重开回顶部, 标题不残留屏外
    close() { panel.style.display = 'none'; },
    setStatus(text, connected) {
      api._lastStatus = [text, connected]; // 双语对/原文存下, 切语言 refreshLang 重渲染
      const shown = Array.isArray(text) ? T(text[0], text[1]) : text;
      const el = $('mp-st');
      el.innerHTML = '<span class="dot' + (connected ? ' on' : '') + '"></span>' + shown;
      el.className = 'st' + (connected ? ' on' : '');
      const mate = $('mp-mate');
      mate.style.display = connected ? 'block' : 'none';
      if (connected) mate.innerHTML = '<b>' +
        (net.role === 'host' ? T('队友已加入', 'Teammate joined') : T('已加入房主房间', 'Joined host room')) +
        '</b><br><span>' + T('双人合作 · Boss 血量 ×1.6 · 倒地可救援',
          'Co-op · Boss HP x1.6 · revive when downed') + '</span>';
      $('mp-start').style.display = connected && net.role === 'host' ? 'inline-block' : 'none';
      diagFloat.style.display = connected ? 'block' : 'none';
      if (!connected) statusEl.style.display = 'none';
    },
    setTopCounter(text) {
      statusEl.textContent = text;
      statusEl.style.display = net.connected ? 'block' : 'none';
    },
    openDiag() {
      panel.style.display = 'flex';
      panel.querySelector('.panel').scrollTop = 0;
      $('mp-diag-box').style.display = 'block';
      $('mp-diag-out').value = hooks.getDiagText();
      $('mp-diag-msg').textContent = T('已生成。点「复制诊断文本」；复制不了就长按文本全选复制。',
        'Generated. Tap copy, or long-press the text to select all.');
    },
  };
  const copyText = (el, okMsg) => {
    if (!el.value) { api.setStatus(['还没有生成码', 'No code yet'], net.connected); return; }
    el.focus(); el.select();
    try { el.setSelectionRange(0, el.value.length); } catch {}
    let ok = false; try { ok = document.execCommand('copy'); } catch {}
    if (ok) { api.setStatus(okMsg, net.connected); return; }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(el.value)
        .then(() => api.setStatus(okMsg, net.connected))
        .catch(() => {
          el.focus(); el.select();
          try { el.setSelectionRange(0, el.value.length); } catch {}
          api.setStatus(['已选中上面的码，长按选「复制」', 'Code selected, long-press and tap Copy'], net.connected);
        });
    } else api.setStatus(['已选中上面的码，长按选「复制」', 'Code selected, long-press and tap Copy'], net.connected);
  };
  let busy = false; // 生成/确认进行中防双击与并发点其它按钮串会话
  $('mp-host').onclick = async () => {
    if (busy) return; busy = true;
    try {
      api.setStatus(['正在生成邀请码…', 'Creating invite code...'], false);
      const code = await net.createInvite(T);
      if (code == null) return; // 已离开/被取代, 不覆写状态与死码
      $('mp-out').value = code;
      api.setStatus(net.noSrflx
        ? ['邀请码已生成（未测到公网地址，异地可能连不上，同一 WiFi 可试）',
            'Invite ready (no public address found; same Wi-Fi may work)']
        : ['邀请码已生成，复制发给队友', 'Invite ready, copy and send it'], false);
    } catch (e) { api.setStatus(e.message, false); }
    finally { busy = false; }
  };
  $('mp-join').onclick = async () => {
    if (busy) return; busy = true;
    try {
      api.setStatus(['正在生成应答码…', 'Creating answer code...'], false);
      const code = await net.joinInvite($('mp-in').value, T);
      if (code == null) return;
      $('mp-out').value = code;
      api.setStatus(['应答码已生成，复制发回房主，等房主确认', 'Answer ready, send it back to the host'], false);
    } catch (e) { api.setStatus(e.message, false); }
    finally { busy = false; }
  };
  $('mp-accept').onclick = async () => {
    if (busy) return; busy = true;
    try {
      api.setStatus(['正在连接…', 'Connecting...'], false);
      await net.acceptAnswer($('mp-in').value, T);
    } catch (e) { api.setStatus(e.message, false); }
    finally { busy = false; }
  };
  $('mp-copy').onclick = () => copyText($('mp-out'),
    ['已复制，发给队友吧', 'Copied, send it to your teammate']);
  $('mp-start').onclick = () => hooks.onHostStart();
  $('mp-leave').onclick = () => hooks.onLeave();
  $('mp-close').onclick = () => { api.close(); if (!net.connected) (hooks.onClose || hooks.onLeave)(); };
  $('mp-diag').onclick = e => { e.stopPropagation(); api.openDiag(); };
  diagFloat.onclick = e => { e.stopPropagation(); api.openDiag(); };
  $('mp-diag-copy').onclick = () => {
    const out = $('mp-diag-out');
    if (!out.value) out.value = hooks.getDiagText();
    copyText(out, ['已复制诊断文本，发给 Muse 即可。', 'Diagnostic copied. Send it to Muse.']);
  };
  return api;
}
