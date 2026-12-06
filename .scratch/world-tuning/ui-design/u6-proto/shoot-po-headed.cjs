#!/usr/bin/env node
'use strict';
/* U6 忙等取证（设计工具 · 只读 · 非交付物）：有头 Chrome + 系统级截屏，回答一个问题——
   「主线程被同步忙等占住期间，CSS transform 关键帧动画（合成器动效）在屏幕上还走不走」。
   用法：node shoot-po-headed.cjs          产物：out/headed/headed-*.png
   口径与坑（留给复核的人）：
   ① 无头 Chrome 的 Page.captureScreenshot 要经主线程，忙等期间不返回——拍不到忙等中的画面；所以这里用有头 Chrome，
      由外部进程（PowerShell + System.Drawing CopyFromScreen）直接从桌面取像素。
   ② 截屏进程提前起好、预热完（加载 System.Drawing、试拍一次），然后挂在 TCP 回环上等指令——PowerShell 冷启动的几百毫秒不进时序。
   ③ 三方对时用的是同一根系统墙钟：PowerShell 取 GetSystemTimePreciseAsFileTime，页面取 performance.timeOrigin + performance.now()。
   ④ 页内另挂一个逐帧 rAF 记录器：忙等前后帧时间戳之间会留一个约 10 秒的空洞 = 主线程被占的区间（独立于截图的旁证）。
   ⑤ po.html 的阻塞是在点击后约 2 帧开始的（nextPaint = rAF×2），所以任务书里「点击后 +0.3s 的忙等前对照」其实已落在忙等期内；
      真正的忙等前对照另拍一张 headed-0-preblock.png（pointerdown 之后、click 之前，过渡页已盖上、主线程空闲）。
   ⑥ 清理：退出前杀 Chrome、删临时 user-data-dir；本脚本只写 out/headed/ 下的新文件。
   ⑦ 实测坑（2026-11-27，Chrome 158 / Win11 150% 缩放 / 桌面同时有人在用）：
      · 实验窗口开机时开在别的窗口后面，Chrome 的原生窗口遮挡判定会把页面判成 hidden（外框 0×0、内容区一片白），
        事后把窗口拉到前台也不恢复——所以加了 --disable-features=CalculateNativeWinOcclusion（另加 --no-first-run 避开首次运行页）；
      · 仅「置顶不激活」时窗口仍不在被拍的桌面上，必须先激活一次（会抢一次焦点）再置顶；量测前整窗拍一张 window-check.png 备查；
      · DPR=1.5：PowerShell 进程声明 DPI 感知后按物理像素裁切，裁切框 = CSS 像素 × dpr。 */
const {spawn, execFileSync} = require('child_process');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PS = 'powershell.exe';
const DIR = __dirname;
const OUT = path.join(DIR, 'out', 'headed');
const PAGE = 'file:///' + path.join(DIR, 'po.html').replace(/\\/g, '/');
const TARGET = PAGE + '?r=1#sc=0&st=B&w=10';
const PORT = 31000 + Math.floor(Math.random() * 900);
const MARGIN = 12;
const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'u6-headed-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wall = () => performance.timeOrigin + performance.now(); /* 墙钟 ms：与页面、PowerShell 同一根系统时钟 */
const until = async (t) => { const d = t - wall(); if (d > 0) await sleep(d); };
const enc = (s) => Buffer.from(s, 'utf16le').toString('base64');
const r1 = (x) => Math.round(x * 10) / 10;

/* ---------- 截屏进程：预热后挂在 TCP 回环上等指令；一行一条：shot|x|y|w|h|out.png → DONE t0 t1 black=… ---------- */
const PS_SHOT = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
try {
Add-Type -Namespace U6 -Name Native -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
[DllImport("kernel32.dll")] public static extern void GetSystemTimePreciseAsFileTime(out long ft);
'@
} catch {}
$inv = [System.Globalization.CultureInfo]::InvariantCulture
$dpi = 'n/a'
try { $dpi = [string][U6.Native]::SetProcessDPIAware() } catch { $dpi = 'fail' }
function NowMs {
  $ft = [long]0
  try { [U6.Native]::GetSystemTimePreciseAsFileTime([ref]$ft); return ($ft - 116444736000000000) / 10000 } catch { return ([DateTime]::UtcNow.Ticks - 621355968000000000) / 10000 }
}
function Cap([int]$dx, [int]$dy, [int]$dw, [int]$dh) {
  $bmp = New-Object System.Drawing.Bitmap -ArgumentList $dw, $dh
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($dx, $dy, 0, 0, (New-Object System.Drawing.Size -ArgumentList $dw, $dh))
  $g.Dispose()
  return ,$bmp
}
function BlackFrac($bmp) {
  $n = 0; $k = 0
  for ($yy = 0; $yy -lt $bmp.Height; $yy += 16) { for ($xx = 0; $xx -lt $bmp.Width; $xx += 16) { $c = $bmp.GetPixel($xx, $yy); $k++; if ($c.R -lt 8 -and $c.G -lt 8 -and $c.B -lt 8) { $n++ } } }
  return $n / [Math]::Max(1, $k)
}
$cli = New-Object System.Net.Sockets.TcpClient
$cli.Connect('127.0.0.1', [int]$env:U6_PORT)
$st = $cli.GetStream()
$rd = New-Object System.IO.StreamReader -ArgumentList $st, [System.Text.Encoding]::UTF8
function Reply([string]$s) { $b = [System.Text.Encoding]::UTF8.GetBytes($s + [char]10); $script:st.Write($b, 0, $b.Length); $script:st.Flush() }
try { $w = Cap 0 0 1 1; $w.Dispose(); Reply ('HELLO dpi=' + $dpi + ' warm=ok') } catch { Reply ('HELLO ERR ' + $_.Exception.Message) }
while ($true) {
  $line = $rd.ReadLine()
  if ($null -eq $line) { exit 3 }
  $p = $line.Split('|')
  if ($p[0] -eq 'quit') { exit 0 }
  if ($p[0] -eq 'shot') {
    try {
      $t0 = NowMs
      $bmp = Cap ([int]$p[1]) ([int]$p[2]) ([int]$p[3]) ([int]$p[4])
      $t1 = NowMs
      $bf = BlackFrac $bmp
      $bmp.Save($p[5], [System.Drawing.Imaging.ImageFormat]::Png)
      $bmp.Dispose()
      Reply ('DONE ' + $t0.ToString('F4', $inv) + ' ' + $t1.ToString('F4', $inv) + ' black=' + $bf.ToString('F4', $inv))
    } catch { Reply ('ERR ' + $_.Exception.Message) }
  } else { Reply ('ERR unknown ' + $p[0]) }
}
`;

/* ---------- 差异统计：整幅逐像素比（C# 内联，比逐行抽样更严），可另存「差异标红」图 ---------- */
const PS_COMPARE = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$src = @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class U6Cmp {
  public static string Diff(string a, string b, int inset, int thr, string outPng) {
    using (Bitmap A = new Bitmap(a))
    using (Bitmap B = new Bitmap(b)) {
      int w = Math.Min(A.Width, B.Width), h = Math.Min(A.Height, B.Height);
      BitmapData da = A.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
      BitmapData db = B.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
      int sa = Math.Abs(da.Stride), sb = Math.Abs(db.Stride);
      byte[] pa = new byte[sa * h], pb = new byte[sb * h];
      Marshal.Copy(da.Scan0, pa, 0, pa.Length); Marshal.Copy(db.Scan0, pb, 0, pb.Length);
      long n = 0, tot = 0; int maxd = 0;
      Bitmap D = null; BitmapData dd = null; byte[] pd = null; int sd = 0;
      if (outPng != "") { D = new Bitmap(w, h, PixelFormat.Format24bppRgb); dd = D.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.WriteOnly, PixelFormat.Format24bppRgb); sd = Math.Abs(dd.Stride); pd = new byte[sd * h]; }
      for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
          int ia = y * sa + x * 4, ib = y * sb + x * 4;
          int d = Math.Max(Math.Abs(pa[ia] - pb[ib]), Math.Max(Math.Abs(pa[ia + 1] - pb[ib + 1]), Math.Abs(pa[ia + 2] - pb[ib + 2])));
          bool inside = x >= inset && y >= inset && x < w - inset && y < h - inset;
          if (inside) { tot++; if (d > thr) n++; if (d > maxd) maxd = d; }
          if (pd != null) { int id = y * sd + x * 3; bool ch = d > thr; pd[id] = ch ? (byte)0 : (byte)(pa[ia] * 0.45); pd[id + 1] = ch ? (byte)0 : (byte)(pa[ia + 1] * 0.45); pd[id + 2] = ch ? (byte)255 : (byte)(pa[ia + 2] * 0.45); }
        }
      }
      if (D != null) { Marshal.Copy(pd, 0, dd.Scan0, pd.Length); D.UnlockBits(dd); D.Save(outPng, ImageFormat.Png); D.Dispose(); }
      A.UnlockBits(da); B.UnlockBits(db);
      return n + "," + tot + "," + maxd;
    }
  }
}
'@
Add-Type -TypeDefinition $src -ReferencedAssemblies System.Drawing
$pairs = [Environment]::GetEnvironmentVariable('U6_PAIRS') | ConvertFrom-Json
$res = @()
foreach ($p in $pairs) {
  try {
    $r = [U6Cmp]::Diff($p.a, $p.b, [int]$p.inset, [int]$p.thr, [string]$p.out)
    $f = $r.Split(',')
    $res += [pscustomobject]@{ name = $p.name; thr = [int]$p.thr; inset = [int]$p.inset; diff = [long]$f[0]; total = [long]$f[1]; ratio = [math]::Round([long]$f[0] / [Math]::Max(1, [long]$f[1]), 6); maxd = [int]$f[2] }
  } catch { $res += [pscustomobject]@{ name = $p.name; err = $_.Exception.Message } }
}
[Console]::Out.WriteLine(($res | ConvertTo-Json -Compress))
`;

/* ---------- 置前：浏览器窗口若被别的窗口盖住，Chrome 会把页面判成 hidden、停止出帧；把本实例最大的可见顶层窗口拉到前台 ---------- */
const PS_FRONT = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public class U6Front {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint a, uint b, bool attach);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr SetFocus(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
  public static string Go(uint pid, int cmd) {
    IntPtr best = IntPtr.Zero; long bestArea = 0; string list = "";
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      uint p; GetWindowThreadProcessId(h, out p);
      if (p == pid && IsWindowVisible(h)) {
        RECT r; GetWindowRect(h, out r); long area = (long)(r.R - r.L) * (r.B - r.T);
        list += h.ToInt64() + ":" + (r.R - r.L) + "x" + (r.B - r.T) + "@" + r.L + "," + r.T + (IsIconic(h) ? "i" : "") + " ";
        if (area > bestArea) { bestArea = area; best = h; }
      }
      return true;
    }, IntPtr.Zero);
    if (best == IntPtr.Zero) return "nowindow " + list;
    if (cmd == 2) { bool tp = SetWindowPos(best, new IntPtr(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010); return "topmostNoActivate=" + tp + " windows=" + list; }
    if (cmd == 1) {
      if (IsIconic(best)) ShowWindow(best, 9);
      IntPtr fg = GetForegroundWindow(); uint dummy; uint fgT = GetWindowThreadProcessId(fg, out dummy); uint me = GetCurrentThreadId();
      bool att = fgT != me && fgT != 0 && AttachThreadInput(me, fgT, true);
      BringWindowToTop(best); bool sf = SetForegroundWindow(best); SetFocus(best);
      if (att) AttachThreadInput(me, fgT, false);
      uint p2; GetWindowThreadProcessId(GetForegroundWindow(), out p2);
      return "hwnd=" + best.ToInt64() + " setForeground=" + sf + " fgIsThisChrome=" + (p2 == pid) + " windows=" + list;
    }
    RECT rr; GetWindowRect(best, out rr); uint pp; GetWindowThreadProcessId(GetForegroundWindow(), out pp);
    return "hwnd=" + best.ToInt64() + " rect=" + rr.L + "," + rr.T + "," + rr.R + "," + rr.B + " fgIsThisChrome=" + (pp == pid) + " windows=" + list;
  }
}
'@
[U6Front]::SetProcessDPIAware() | Out-Null
[Console]::Out.WriteLine([U6Front]::Go([uint32]$env:U6_PID, [int]$env:U6_CMD))
`;

function startShooter() {
  return new Promise((resolve, reject) => {
    const lines = []; const waiters = []; let sock = null; let buf = ''; let err = '';
    const srv = net.createServer((c) => {
      sock = c; c.setNoDelay(true);
      c.on('data', (d) => {
        buf += d.toString('utf8'); let i;
        while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).replace(/\r$/, ''); buf = buf.slice(i + 1); if (waiters.length) waiters.shift()(line); else lines.push(line); }
      });
      c.on('error', () => {});
      c.on('close', () => { if (waiters.length) waiters.shift()('CLOSED'); });
    });
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const ps = spawn(PS, ['-NoProfile', '-NonInteractive', '-EncodedCommand', enc(PS_SHOT)], {stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true,
        env: Object.assign({}, process.env, {U6_PORT: String(srv.address().port)})});
      ps.stderr.on('data', (d) => { err += d.toString('utf8'); });
      ps.on('exit', (code) => { if (waiters.length) waiters.shift()('EXIT ' + code + ' ' + err.slice(-600)); });
      const next = () => (lines.length ? Promise.resolve(lines.shift()) : new Promise((r) => waiters.push(r)));
      const ask = async (cmd) => { if (!sock) throw new Error('shooter not connected'); sock.write(cmd + '\n'); return next(); };
      const hello = Promise.race([next(), new Promise((_, rej) => setTimeout(() => rej(new Error('shooter hello timeout; stderr: ' + err.slice(-600))), 30000))]);
      resolve({ask, hello, ps, close: async () => { try { await Promise.race([ask('quit'), sleep(3000)]); } catch (e) {} try { sock && sock.destroy(); } catch (e) {} srv.close(); }});
    });
  });
}

(async () => {
  fs.mkdirSync(OUT, {recursive: true});
  const rec = {shots: [], notes: [], pageErrors: [], diffs: [], noDesktop: false};
  const ascii = (s) => String(s).replace(/[^\x20-\x7e]/g, '?'); /* 日志只用 ASCII（中文经管道会乱码） */
  let chrome = null; let shooter = null; let ws = null; let seq = 0; const pending = new Map();
  const send = (method, params) => new Promise((res, rej) => { const id = ++seq; pending.set(id, {res, rej}); ws.send(JSON.stringify({id, method, params: params || {}})); });
  const ev = (expression) => send('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true})
    .then((r) => (r.exceptionDetails ? 'EXC ' + JSON.stringify(r.exceptionDetails.exception && r.exceptionDetails.exception.description) : r.result.value));
  const HOT = 'document.getElementById(\'hot\')';
  let rc = null; let clickWall = null; let block = null;
  const shoot = async (name, at) => {
    await until(at);
    const file = path.join(OUT, name + '.png');
    const rep = await shooter.ask(['shot', rc.x, rc.y, rc.w, rc.h, file].join('|'));
    const m = /^DONE ([0-9.]+) ([0-9.]+) black=([0-9.]+)$/.exec(rep);
    if (!m) throw new Error('shooter reply for ' + name + ': ' + rep);
    const s = {name, file, t0: +m[1], t1: +m[2], black: +m[3]};
    rec.shots.push(s); return s;
  };
  const finish = () => {
    console.log('---- shots ----');
    for (const s of rec.shots) {
      const rel = clickWall == null ? 'n/a' : '[' + r1(s.t0 - clickWall) + ', ' + r1(s.t1 - clickWall) + '] ms  mid ' + r1((s.t0 + s.t1) / 2 - clickWall) + ' ms';
      console.log(s.name + '  ' + s.file + '\n    capture window rel-to-click: ' + rel + '  black=' + (s.black * 100).toFixed(1) + '%');
    }
    for (const d of rec.diffs) { if (d.err) console.log('diff ' + d.name + ': ERR ' + d.err); else console.log('diff ' + d.name + ': ' + d.diff + '/' + d.total + ' = ' + (d.ratio * 100).toFixed(3) + '%  (thr=' + d.thr + ', maxDelta=' + d.maxd + ')'); }
    if (block) console.log('---- main-thread blocked interval (rAF gap) rel-to-click: [+' + r1(block.start - clickWall) + ', +' + r1(block.end - clickWall) + ']  length ' + r1(block.len) + ' ms; next-largest gap ' + r1(block.next) + ' ms');
    for (const n of rec.notes) console.log('note: ' + n);
    if (rec.pageErrors.length) console.log('page errors:\n  ' + rec.pageErrors.join('\n  '));
  };
  try {
    shooter = await startShooter();
    const hello = await shooter.hello;
    console.log('shooter: ' + hello);
    if (!/^HELLO dpi=.* warm=ok$/.test(hello)) throw new Error('shooter unusable: ' + hello);
    const dpiAware = /dpi=True/.test(hello);
    chrome = spawn(CHROME, ['--new-window', '--no-first-run', '--disable-features=CalculateNativeWinOcclusion', '--window-position=0,0', '--window-size=1000,820',
      '--remote-debugging-port=' + PORT, '--user-data-dir=' + udd, '--allow-file-access-from-files', 'about:blank'], {stdio: 'ignore'});
    rec.notes.push('extra flags: --no-first-run, --disable-features=CalculateNativeWinOcclusion (window was judged occluded at launch because it opened behind another window; page stayed hidden/blank, outer 0x0, even after being brought to front)');
    let ver = null;
    for (let i = 0; i < 50 && !ver; i++) { try { ver = await (await fetch('http://127.0.0.1:' + PORT + '/json/version')).json(); } catch (e) { await sleep(200); } }
    if (!ver) throw new Error('chrome did not open the debugging port');
    console.log('chrome: ' + ver.Browser + '  port ' + PORT);
    const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
    const target = list.find((t) => t.type === 'page');
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && pending.has(d.id)) { const q = pending.get(d.id); pending.delete(d.id); if (d.error) q.rej(new Error(d.error.message)); else q.res(d.result); } else if (d.method === 'Runtime.exceptionThrown') {
        rec.pageErrors.push('page exception: ' + (d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text));
      } else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') rec.pageErrors.push('log: ' + d.params.entry.text + ' ' + (d.params.entry.url || ''));
    };
    await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
    await send('Page.navigate', {url: TARGET});
    try {
      const gw = await send('Browser.getWindowForTarget', {targetId: target.id});
      console.log('browser window: ' + JSON.stringify(gw));
      if (gw.bounds.windowState !== 'normal' || !gw.bounds.width || !gw.bounds.height) {
        console.log('browser window -> normal 1000x820 @0,0: ' + JSON.stringify(await send('Browser.setWindowBounds', {windowId: gw.windowId, bounds: {left: 0, top: 0, width: 1000, height: 820, windowState: 'normal'}})));
      }
      console.log('bringToFront: ' + JSON.stringify(await send('Page.bringToFront')));
    } catch (e) { rec.notes.push('Browser window api: ' + e.message); }
    let ok = false;
    for (let i = 0; i < 60 && !ok; i++) { ok = await ev("document.readyState === 'complete' && getComputedStyle(document.getElementById('before')).backgroundImage !== 'none'"); if (!ok) await sleep(150); }
    if (!ok) throw new Error('page did not become ready');
    await ev("(async () => { const ld = (s) => new Promise((r) => { const i = new Image(); i.onload = i.onerror = () => r(); i.src = s; }); await Promise.all(['out/frame-1-menu.png', 'out/atlas.png'].map(ld)); return 'ok'; })()");
    /* 等窗口真正可见：新 profile 首次启动时浏览器窗口晚于页面加载才显示；被别的窗口盖住时 Chrome 也报 hidden */
    const front = (cmd) => { try {
      return execFileSync(PS, ['-NoProfile', '-NonInteractive', '-EncodedCommand', enc(PS_FRONT)], {encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'],
        env: Object.assign({}, process.env, {U6_PID: String(chrome.pid), U6_CMD: String(cmd)})}).trim();
    } catch (e) { return 'ERR ' + (e.stdout || e.message); } };
    let last = ''; let shown = false;
    for (let i = 0; i < 40 && !shown; i++) {
      const v = JSON.parse(await ev('JSON.stringify({vis: document.visibilityState, ow: outerWidth, oh: outerHeight, iw: innerWidth, ih: innerHeight})'));
      if (JSON.stringify(v) !== last) { console.log('window t+' + (i * 250) + 'ms: ' + JSON.stringify(v)); last = JSON.stringify(v); }
      shown = v.vis === 'visible' && v.ow >= v.iw && v.oh > v.ih;
      if (!shown && (i === 4 || i === 20)) console.log('window not visible -> bring to front: ' + front(1));
      if (!shown) await sleep(250);
    }
    if (!shown) {
      console.log('diag capture of whole window rect: ' + await shooter.ask(['shot', 0, 0, 1500, 1230, path.join(OUT, 'diag-window.png')].join('|')));
      throw new Error('browser window never became visible (occluded or not shown); last=' + last + ' front=' + front(0));
    }
    console.log('window state: ' + front(0));
    /* 桌面正被同时使用：实验窗口会被用户自己的窗口盖住，系统截屏就拍到别人的窗口。置顶（不抢焦点、不移动不改大小），跑完杀掉 */
    console.log('activate + topmost: ' + front(1) + ' | ' + front(2));
    rec.notes.push('experiment window was activated and set HWND_TOPMOST for the run because the desktop was in concurrent use');
    await sleep(600);
    console.log('whole-window check capture: ' + await shooter.ask(['shot', 0, 0, 1500, 1230, path.join(OUT, 'window-check.png')].join('|')));
    await sleep(800);
    const env = JSON.parse(await ev("JSON.stringify({vis: document.visibilityState, rm: matchMedia('(prefers-reduced-motion: reduce)').matches, url: location.href, st: document.querySelector('#stRow .btn.on').textContent, wait: (location.hash.match(/w=(\\d+)/) || [])[1]})"));
    console.log('page: ' + ascii(JSON.stringify(env)));
    if (env.st.indexOf('B') !== 0 || env.wait !== '10') throw new Error('page config mismatch');
    if (env.vis !== 'visible') rec.notes.push('visibilityState=' + env.vis + ' (window may be occluded)');
    if (env.rm) { await send('Emulation.setEmulatedMedia', {media: '', features: [{name: 'prefers-reduced-motion', value: 'no-preference'}]}); rec.notes.push('OS asks for reduced motion; emulated no-preference via CDP'); }
    const M = JSON.parse(await ev("JSON.stringify({sx: screenX, sy: screenY, ox: outerWidth - innerWidth, oy: outerHeight - innerHeight, dpr: devicePixelRatio, rect: document.getElementById('stage').getBoundingClientRect()})"));
    const k = dpiAware ? M.dpr : 1; /* PowerShell 进程 DPI 感知成功时用物理像素，否则沿用 CSS 像素 */
    rc = {x: Math.round((M.sx + M.ox / 2 + M.rect.x - MARGIN) * k), y: Math.round((M.sy + M.oy + M.rect.y - MARGIN) * k), w: Math.round((M.rect.width + 2 * MARGIN) * k), h: Math.round((M.rect.height + 2 * MARGIN) * k)};
    console.log('metrics: ' + JSON.stringify({sx: M.sx, sy: M.sy, ox: M.ox, oy: M.oy, dpr: M.dpr, rect: [r1(M.rect.x), r1(M.rect.y), r1(M.rect.width), r1(M.rect.height)], crop: rc, psScale: k}));
    if (M.dpr !== 1) rec.notes.push('devicePixelRatio=' + M.dpr);
    if (!dpiAware) rec.notes.push('PowerShell SetProcessDPIAware failed (' + hello + ')');
    /* 预检：忙等之前拍两张（间隔 600ms）。全黑 = 当前会话没有可截的桌面 */
    const pf1 = await shoot('preflight-1', 0); await sleep(600); await shoot('preflight-2', 0);
    if (pf1.black > 0.98) { rec.noDesktop = true; rec.notes.push('preflight capture is ' + (pf1.black * 100).toFixed(1) + '% black -> no desktop in this session, cannot capture'); finish(); } else {
      await ev("window.__u6 = {ticks: [], on: true}; (function () { function tick() { if (!window.__u6.on) return; window.__u6.ticks.push(performance.now()); requestAnimationFrame(tick); } tick(); })(); 'ok'");
      const pressAt = wall();
      await ev(HOT + ".dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true})); 'ok'");
      await shoot('headed-0-preblock', pressAt + 130); /* 忙等前对照：过渡页已盖上、主线程空闲 */
      await until(pressAt + 300);
      const c = JSON.parse(await ev("(() => { const t = performance.now(); document.getElementById('hot').click(); return JSON.stringify({t: t, origin: performance.timeOrigin}); })()"));
      clickWall = c.origin + c.t;
      await shoot('headed-0-pre', clickWall + 300);
      await shoot('headed-1-mid', clickWall + 1500);
      await shoot('headed-2-late', clickWall + 4000);
      await until(clickWall + 12600); /* 忙等 10s + 揭幕约 1.9s 之后，主线程已空闲 */
      const tail = JSON.parse(await ev("JSON.stringify({ticks: window.__u6.ticks, origin: performance.timeOrigin, clock: document.getElementById('clock').textContent, read: document.getElementById('read').textContent, vis: document.visibilityState})"));
      await ev("window.__u6.on = false; 'ok'");
      let gi = 0; let gmax = -1; let g2 = -1;
      for (let i = 1; i < tail.ticks.length; i++) { const g = tail.ticks[i] - tail.ticks[i - 1]; if (g > gmax) { g2 = gmax; gmax = g; gi = i - 1; } else if (g > g2) g2 = g; }
      if (tail.ticks.length >= 10) block = {start: tail.origin + tail.ticks[gi], end: tail.origin + tail.ticks[gi + 1], len: gmax, next: g2}; else rec.notes.push('rAF ticker has only ' + tail.ticks.length + ' ticks - page was not animating');
      console.log('page readout: clock="' + ascii(tail.clock) + '" read="' + ascii(tail.read) + '" rAF ticks=' + tail.ticks.length + ' vis=' + tail.vis);
      /* 差异统计（全像素） */
      const inset = Math.round(MARGIN * k);
      const P = (name, a, b, ins, thr, out) => ({name, a: path.join(OUT, a), b: path.join(OUT, b), inset: ins, thr, out: out ? path.join(OUT, out) : ''});
      const pairs = [
        P('mid-vs-late FULL crop', 'headed-1-mid.png', 'headed-2-late.png', 0, 16, 'headed-diff-1-mid-vs-2-late.png'),
        P('mid-vs-late inner (inset ' + inset + ')', 'headed-1-mid.png', 'headed-2-late.png', inset, 16, ''),
        P('mid-vs-late inner thr48', 'headed-1-mid.png', 'headed-2-late.png', inset, 48, ''),
        P('pre-vs-mid inner', 'headed-0-pre.png', 'headed-1-mid.png', inset, 16, ''),
        P('preblock-vs-pre inner', 'headed-0-preblock.png', 'headed-0-pre.png', inset, 16, ''),
        P('preflight1-vs-2 inner (noise baseline)', 'preflight-1.png', 'preflight-2.png', inset, 16, ''),
        P('mid-vs-mid self (must be 0)', 'headed-1-mid.png', 'headed-1-mid.png', inset, 16, '')
      ];
      let so = execFileSync(PS, ['-NoProfile', '-NonInteractive', '-EncodedCommand', enc(PS_COMPARE)], {encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 24, env: Object.assign({}, process.env, {U6_PAIRS: JSON.stringify(pairs)})});
      so = so.trim(); rec.diffs = JSON.parse(so.charAt(0) === '[' ? so : '[' + so + ']');
      finish();
    }
  } catch (e) {
    console.error('FAIL ' + (e && e.stack || e)); process.exitCode = 1; finish();
  } finally {
    try { ws && ws.close(); } catch (e) {}
    let killed = 'n/a';
    if (chrome) { try { chrome.kill(); await new Promise((r) => { if (chrome.exitCode !== null) r(); else { chrome.once('exit', r); setTimeout(r, 5000); } }); killed = chrome.exitCode !== null || chrome.signalCode !== null ? 'yes' : 'no'; } catch (e) { killed = 'err ' + e.message; } }
    if (shooter) { try { await shooter.close(); } catch (e) {} }
    let removed = false;
    try { fs.rmSync(udd, {recursive: true, force: true, maxRetries: 30, retryDelay: 200}); } catch (e) {}
    removed = !fs.existsSync(udd);
    console.log('cleanup: chromeKilled=' + killed + ' userDataDirRemoved=' + removed + (removed ? '' : ' (' + udd + ')'));
  }
})();
