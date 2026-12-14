// 短时 Pre-adaptation 晕动实验 (WebXR, three.js r160)
// Trial: blank -> adapt (dots / fixation) -> nauseogenic flight -> FMS rating -> ITI
import * as THREE from 'three';

const VERSION = '2.4.0';

// ------------------------------------------------------------------ 参数
// [key, label, default, type, help, group]
const G6 = 'Czuba 模式（Czuba et al., 2011）  Czuba mode', G7 = '后效测试（motion nulling）  MAE test (motion nulling)';
const G1 = '被试 / Session  Participant / Session', G2 = '时间  Timing', G3 = 'Dots（论文参数）  Dots (paper parameters)', G4 = '致晕飞行  Nauseogenic flight', G5 = '场景  Scene';
const SCHEMA = [
  ['pid', '被试 ID  Participant ID', 'P01', 'text', '', G1],
  ['session', '第几次 session  Session no.', 1, 'int', '从 1 开始  Starts at 1', G1],
  ['cond', '实验条件  Condition', 'NoAdapt', ['NoAdapt:无适应（注视点） No adaptation (fixation)', 'StaticDots:静止 dots  Static dots', 'Approaching:靠近 dots  Approaching dots', 'Receding:远离 dots  Receding dots'], '每次 session 手动选择  Chosen manually for each session', G1],
  ['adapter', '适应刺激类型  Adapter type', 'paper', ['paper:原论文 dots  Paper dots', 'czuba:Czuba 2011 复刻  Czuba 2011 replication'], 'Czuba：双眼分视立体镜，只有视差变化  Dichoptic stereogram, disparity only', G1],
  ['nTrials', 'Trial 数  Number of trials', 12, 'int', '12 × 5 s = 60 s，与论文飞行时长一致  Matches the 60-s flight in the paper', G1],
  ['stopFms', '停止阈值 FMS ≥  Stop threshold FMS ≥', 15, 'int', '达到即结束 session  Session ends when reached', G1],
  ['maeProbes', 'MAE 检验 trial 数  MAE probe trials', 0, 'int', '主 trial 后；0 = 不做  After main trials; 0 = none', G1],

  ['preBlank', '适应前黑屏 (s)  Blank before adaptation (s)', 0.5, 'num', '', G2],
  ['adaptDur', '适应刺激时长 (s)  Adaptation duration (s)', 3, 'num', '', G2],
  ['flightDur', '飞行时长 (s)  Flight duration (s)', 5, 'num', '', G2],
  ['postBlank', '飞行后黑屏 (s)  Blank after flight (s)', 0.2, 'num', '', G2],
  ['iti', 'ITI (s)  Inter-trial interval (s)', 1.0, 'num', '', G2],
  ['ratingTimeout', '打分超时 (s)  Rating timeout (s)', 15, 'num', '0 = 不超时  0 = no timeout', G2],
  ['fmsStartPrev', 'FMS 起始值 = 上次评分  FMS starts at previous rating', true, 'bool', '不勾选则每次从 0  Unchecked: starts at 0', G2],
  ['maeTestDur', 'MAE 检验静止点时长 (s)  MAE test duration (s)', 1, 'num', '', G2],

  ['nDots', '点数  Number of dots', 100, 'int', '', G3],
  ['rMin', '最近距离 rMin (m)  Nearest distance rMin (m)', 3, 'num', '', G3],
  ['rMax', '最远距离 rMax (m)  Farthest distance rMax (m)', 8, 'num', '', G3],
  ['cone', '圆锥半角 (°)  Cone half-angle (°)', 40, 'num', '', G3],
  ['exclusion', '中央排除半角 (°)  Central exclusion half-angle (°)', 0, 'num', '0 = full；>0 = peripheral', G3],
  ['sizeMin', '最小视角 (°)  Min. angular size (°)', 0.10, 'num', '生成时  At generation', G3],
  ['sizeMax', '最大视角 (°)  Max. angular size (°)', 0.20, 'num', '生成时  At generation', G3],
  ['sizeJit', '大小随机 ±  Size jitter ±', 0.20, 'num', '0.2 = ±20%', G3],
  ['dotSpeed', '点径向速度 (m/s)  Radial dot speed (m/s)', 6, 'num', '论文中 = V0  = V0 in the paper', G3],
  ['envT', '透明度包络周期 T (s)  Opacity envelope period T (s)', 3, 'num', 'sin² 包络  sin² envelope', G3],
  ['gateN', '每 N 帧显示 1 帧  Show 1 of every N frames', 3, 'int', '论文 = 3；1 = 连续  Paper = 3; 1 = continuous', G3],
  ['deskDotScale', '桌面模式点放大倍数  Desktop dot scale', 15, 'num', '仅桌面测试；VR 中始终用论文大小  Desktop only; VR always uses paper size', G3],
  ['fixSize', '注视十字大小 (°)  Fixation cross size (°)', 3, 'num', '视角，不随距离变  Visual angle, independent of distance', G3],
  ['fixDist', '注视十字距离 (m)  Fixation cross distance (m)', 5.5, 'num', '默认 = (rMin + rMax) / 2  Default = (rMin + rMax) / 2', G3],
  ['fixAll', 'dots 条件也显示注视十字  Show fixation in dot conditions', true, 'bool', '不勾选则只有无适应条件显示十字  Unchecked: only in No adaptation', G3],

  ['speed', '基础前进速度 (m/s)  Base forward speed (m/s)', 12, 'num', '越快光流越强  Faster = stronger optic flow', G4],
  ['speedOscA', '速度波动幅度（比例）  Speed oscillation (fraction)', 0.35, 'num', '0.35 = ±35%', G4],
  ['speedOscF', '速度波动频率 (Hz)  Speed oscillation freq. (Hz)', 0.5, 'num', '', G4],
  ['pulseDv', '加速脉冲 Δv (m/s)  Acceleration pulse Δv (m/s)', 8, 'num', '0 = 无  0 = none', G4],
  ['pulseTimes', '脉冲时刻 (s)  Pulse times (s)', '1.5,3.5', 'text', '逗号分隔  Comma-separated', G4],
  ['pulseW', '脉冲宽度 (s)  Pulse width (s)', 0.35, 'num', '', G4],
  ['rollA', 'Roll 幅度 (°)  Roll amplitude (°)', 15, 'num', '', G4],
  ['rollF', 'Roll 频率 (Hz)  Roll frequency (Hz)', 0.2, 'num', '0.1–0.3 Hz 最致晕  Most nauseogenic', G4],
  ['yawA', 'Yaw 幅度 (°)  Yaw amplitude (°)', 10, 'num', '', G4],
  ['yawF', 'Yaw 频率 (Hz)  Yaw frequency (Hz)', 0.2, 'num', '', G4],
  ['pitchA', 'Pitch 幅度 (°)  Pitch amplitude (°)', 5, 'num', '', G4],
  ['pitchF', 'Pitch 频率 (Hz)  Pitch frequency (Hz)', 0.25, 'num', '', G4],
  ['bobA', '上下颠簸 (m)  Vertical bob (m)', 0.06, 'num', '', G4],
  ['bobF', '颠簸频率 (Hz)  Bob frequency (Hz)', 1.6, 'num', '1–2 Hz', G4],
  ['swayA', '左右摆动 (m)  Lateral sway (m)', 0.25, 'num', '', G4],
  ['swayF', '摆动频率 (Hz)  Sway frequency (Hz)', 0.3, 'num', '', G4],
  ['jitPos', '镜头抖动位置 (m)  Camera jitter, position (m)', 0.02, 'num', '', G4],
  ['jitRot', '镜头抖动角度 (°)  Camera jitter, rotation (°)', 0.8, 'num', '', G4],
  ['jitF', '抖动基频 (Hz)  Jitter base frequency (Hz)', 6, 'num', '', G4],
  ['rampIn', '振荡淡入 (s)  Oscillation ramp-in (s)', 0.2, 'num', '0 = 突然开始  0 = abrupt onset', G4],

  ['tunnelR', '隧道半径 (m)  Tunnel radius (m)', 3, 'num', '越窄光流越强  Narrower = stronger optic flow', G5],
  ['bend', '路径弯曲 (m / 20 m)  Path curvature (m per 20 m)', 6, 'num', '0 = 直线  0 = straight', G5],
  ['nSegments', '不同路段数  Number of path segments', 6, 'int', '每个 trial 按顺序轮换  Rotated across trials', G5],
  ['seed', '随机种子  Random seed', 1, 'int', '所有条件相同  Same for all conditions', G5],
  ['ringEvery', '光环间距 (m)  Ring spacing (m)', 6, 'num', '', G5],
  ['fogFar', '雾远端 (m)  Fog far distance (m)', 90, 'num', '', G5],
  ['fps', '目标帧率 (Hz)  Target frame rate (Hz)', 90, 'int', 'Quest 3: 72/90/120', G5],

  ['czN', '点数  Number of dots', 80, 'int', '仅在不保持密度时使用  Used only when density is not kept', G6],
  ['czKeepDensity', '保持 Czuba 的点密度  Keep Czuba dot density', true, 'bool', '点数按环形面积自动计算（80 点 / 2.5–8°）  N scaled by annulus area', G6],
  ['czSize', '点大小 (°)  Dot size (°)', 0.15, 'num', '9 arcmin', G6],
  ['czEccMin', '环形内径 (°)  Annulus inner eccentricity (°)', 2.5, 'num', '', G6],
  ['czEccMax', '环形外径 (°)  Annulus outer eccentricity (°)', 30, 'num', 'Czuba 原文 8°（显示器只有 22°）  Paper: 8° (22° display)', G6],
  ['czDisp', '视差范围 ± (arcmin)  Disparity range ± (arcmin)', 72, 'num', '', G6],
  ['czSpeed', '单眼速度 (°/s)  Monocular speed (°/s)', 0.6, 'num', '两眼相反方向  Opposite in the two eyes', G6],
  ['czPlane', '注视平面距离 (m)  Fixation plane distance (m)', 1.5, 'num', '±72 arcmin 需 ≤ 3 m  ±72 arcmin needs ≤ 3 m', G6],
  ['czGray', '中灰背景  Mid-gray background', true, 'bool', '不勾选则黑色  Unchecked: black', G6],
  ['czNoise', '1/f 噪声纹理  1/f noise texture', true, 'bool', '注视点周围和环外，零视差  Around fixation and outside the annulus, zero disparity', G6],
  ['czCenter', '中央噪声半径 (°)  Central noise radius (°)', 0.75, 'num', '', G6],
  ['czSurround', '外围噪声起点 (°)  Surround noise starts at (°)', 31.8, 'num', 'Czuba 原文 9.8°  Paper: 9.8°', G6],
  ['czBox', '注视方框边长 (°)  Fixation square size (°)', 0.5, 'num', '含 nonius 线  With nonius lines', G6],

  ['mtBlock', '测试组  Block', 'baseline', ['baseline:无适应基线  Baseline (no adaptation)', 'Approaching:靠近适应  Toward adaptation', 'Receding:远离适应  Away adaptation'], '先做基线，再做适应组  Run the baseline first', G7],
  ['mtInitAdapt', '初始适应 (s)  Initial adaptation (s)', 3, 'num', 'Czuba 用 100 s  Czuba used 100 s', G7],
  ['mtTopUp', 'Top-up 适应 (s)  Top-up adaptation (s)', 3, 'num', 'Czuba 用 4 s  Czuba used 4 s', G7],
  ['mtISI', '间隔 (s)  Interstimulus interval (s)', 1.25, 'num', '', G7],
  ['mtTestDur', '测试刺激时长 (s)  Test duration (s)', 1, 'num', '', G7],
  ['mtLife', '测试点寿命 (s)  Test dot lifetime (s)', 0.25, 'num', '', G7],
  ['mtCoh', '一致性水平 (%)  Coherence levels (%)', '5,20,50,80,95', 'text', '靠近和远离各一组  Each used toward and away', G7],
  ['mtReps', '每个水平重复次数  Repetitions per level', 8, 'int', 'Czuba 用 12–24  Czuba used 12–24', G7],
  ['mtUnsure', '允许“无法确定”  Allow "unsure"', true, 'bool', '拟合时记 0.5；不勾选 = Czuba 的二选一  Scored 0.5; unchecked = 2AFC', G7],
  ['mtPractice', '练习 trial 数  Practice trials', 4, 'int', '95% 一致性、有反馈、不计入数据  95% coherence, feedback, not analysed', G7],
  ['mtBreak', '每隔多少 trial 休息  Break every N trials', 20, 'int', '休息后重新做初始适应；0 = 不休息  Initial adaptation repeated after break', G7],
  ['mtBeep', '测试开始提示音  Beep at test onset', true, 'bool', '', G7],
  ['mtLabels', '显示阶段文字  Show phase labels', true, 'bool', '在点区域上方  Above the dot field', G7],
];
const DEFAULTS = Object.fromEntries(SCHEMA.map(s => [s[0], s[2]]));
const LS_KEY = 'preadapt_params_v4';  // 删除的参数在旧缓存里会被忽略
let P = loadParams();

function loadParams() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(LS_KEY) || '{}') }; }
  catch { return { ...DEFAULTS }; }
}
function saveParams() { try { localStorage.setItem(LS_KEY, JSON.stringify(P)); } catch {} }

function buildForm() {
  const grid = document.getElementById('paramGrid');
  const groups = {};
  for (const s of SCHEMA) (groups[s[5]] ||= []).push(s);
  grid.innerHTML = '';
  for (const [g, items] of Object.entries(groups)) {
    const card = document.createElement('div'); card.className = 'card';
    const h = document.createElement('h2'); h.textContent = g; card.appendChild(h);
    for (const [key, label, , type, help] of items) {
      const row = document.createElement('div'); row.className = 'row';
      const lab = document.createElement('label'); lab.htmlFor = 'p_' + key; lab.textContent = label;
      if (help) { const sm = document.createElement('small'); sm.textContent = help; lab.appendChild(sm); }
      let inp;
      if (Array.isArray(type)) {
        inp = document.createElement('select');
        for (const o of type) { const k = o.indexOf(':'); const v = o.slice(0, k), t = o.slice(k + 1); const op = document.createElement('option'); op.value = v; op.textContent = t; inp.appendChild(op); }
        inp.value = P[key];
      } else {
        inp = document.createElement('input');
        if (type === 'bool') { inp.type = 'checkbox'; inp.checked = !!P[key]; }
        else { inp.type = type === 'text' ? 'text' : 'number'; if (type !== 'text') inp.step = 'any'; inp.value = P[key]; }
      }
      inp.id = 'p_' + key;
      inp.addEventListener('change', () => {
        if (type === 'bool') P[key] = inp.checked;
        else if (type === 'int') P[key] = parseInt(inp.value, 10) || 0;
        else if (type === 'num') P[key] = parseFloat(inp.value) || 0;
        else P[key] = inp.value;
        saveParams(); updateStatus();
      });
      row.appendChild(lab); row.appendChild(inp); card.appendChild(row);
    }
    grid.appendChild(card);
  }
}

// ------------------------------------------------------------------ 条件（手动选择）
const COND_CN = { NoAdapt: '无适应（注视点） No adaptation (fixation)', StaticDots: '静止 dots  Static dots', Approaching: '靠近 dots  Approaching dots', Receding: '远离 dots  Receding dots' };
const COND_SHORT = { NoAdapt: ['无适应', 'No adaptation'], StaticDots: ['静止 dots', 'Static dots'], Approaching: ['靠近 dots', 'Approaching dots'], Receding: ['远离 dots', 'Receding dots'] };
function activeCondition() { return P.cond in COND_CN ? P.cond : 'NoAdapt'; }

// ------------------------------------------------------------------ SSQ (Kennedy et al., 1993)
// 英文：Kennedy et al. (1993) 原版条目与原版问卷表格的等级和脚注。
// 法文：UQO 网络心理学实验室加拿大法语版 « Questionnaire sur les cybermalaises »（Bouchard et al., 2007; 2009），逐字采用。
// 中文：未找到经验证的中文版；按原版英文逐条直译，医学术语取常用译法。
const SSQ_ITEMS = [
  { en: 'General discomfort', zh: '全身不适', fr: 'Inconfort général', k: 'NO' },
  { en: 'Fatigue', zh: '疲劳', fr: 'Fatigue', k: 'O' },
  { en: 'Headache', zh: '头痛', fr: 'Mal de tête', k: 'O' },
  { en: 'Eyestrain', zh: '眼睛疲劳', fr: 'Fatigue des yeux', k: 'O' },
  { en: 'Difficulty focusing', zh: '眼睛难以对焦', fr: 'Difficulté à faire le focus', k: 'OD' },
  { en: 'Increased salivation', zh: '唾液增多', fr: 'Augmentation de la salivation', k: 'N' },
  { en: 'Sweating', zh: '出汗', fr: 'Transpiration', k: 'N' },
  { en: 'Nausea', zh: '恶心', fr: 'Nausées', k: 'ND' },
  { en: 'Difficulty concentrating', zh: '难以集中注意力', fr: 'Difficulté à se concentrer', k: 'NO' },
  { en: 'Fullness of head', zh: '头部胀满感', fr: 'Impression de lourdeur dans la tête', k: 'D' },
  { en: 'Blurred vision', zh: '视物模糊', fr: 'Vision embrouillée', k: 'OD' },
  { en: 'Dizzy (eyes open)', zh: '头晕（睁眼时）', fr: 'Étourdissement les yeux ouverts', k: 'D' },
  { en: 'Dizzy (eyes closed)', zh: '头晕（闭眼时）', fr: 'Étourdissement les yeux fermés', k: 'D' },
  { en: 'Vertigo*', zh: '眩晕*', fr: '*Vertiges', k: 'D' },
  { en: 'Stomach awareness**', zh: '胃部异样感**', fr: "**Conscience de l'estomac", k: 'N' },
  { en: 'Burping', zh: '打嗝', fr: 'Rots', k: 'N' },
];
const SSQ_TEXT = {
  en: { name: 'English', title: 'Simulator Sickness Questionnaire (SSQ)', symptom: 'Symptom',
        levels: ['None', 'Slight', 'Moderate', 'Severe'],
        instr: 'Indicate how much each symptom below is affecting you right now.',
        notes: ['* Vertigo is experienced as loss of orientation with respect to vertical upright.',
                '** Stomach awareness is usually used to indicate a feeling of discomfort which is just short of nausea.'],
        source: 'Kennedy, R. S., Lane, N. E., Berbaum, K. S., & Lilienthal, M. G. (1993). International Journal of Aviation Psychology, 3(3), 203–220.',
        pre: 'Pre-exposure (before VR)', post: 'Post-exposure (after the session)', clear: 'Clear', answered: 'Answered', incomplete: 'incomplete' },
  zh: { name: '中文', title: '模拟器晕动症问卷（SSQ）', symptom: '症状',
        levels: ['无', '轻微', '中等', '严重'],
        instr: '请指出下列每种症状此刻对您的影响程度。',
        notes: ['* 眩晕：感到相对于竖直方向失去方位感。', '** 胃部异样感：通常指一种尚未达到恶心程度的胃部不适感。'],
        source: '译自 Kennedy et al. (1993) 英文原版。未找到经过验证的中文版，此为逐条直译。',
        pre: '前测（进入 VR 前）', post: '后测（session 结束后）', clear: '清空', answered: '已答', incomplete: '未填完' },
  fr: { name: 'Français', title: 'Questionnaire sur les cybermalaises (SSQ)', symptom: 'Symptôme',
        levels: ['Pas du tout', 'Un peu', 'Modérément', 'Sévèrement'],
        instr: 'Indiquez à quel point chaque symptôme ci-dessous vous affecte présentement.',
        notes: ["* Les vertiges sont vécus comme une perte de l'orientation par rapport à la position verticale.",
                "** L'expression « conscience de l'estomac » est habituellement utilisée pour désigner un sentiment d'inconfort sans nausée."],
        source: "Version française : Laboratoire de Cyberpsychologie de l'UQO (Bouchard, Robillard & Renaud, 2007; Bouchard, St-Jacques, Renaud & Wiederhold, 2009), adaptée de Kennedy et al. (1993).",
        pre: "Pré-exposition (avant la RV)", post: 'Post-exposition (après la session)', clear: 'Effacer', answered: 'Répondu', incomplete: 'incomplet' },
};
let ssqLang = (() => { try { return localStorage.getItem('preadapt_ssq_lang') || 'en'; } catch { return 'en'; } })();
if (!SSQ_TEXT[ssqLang]) ssqLang = 'en';
const ssqTime = {};
function buildSSQ(id) {
  const box = document.getElementById(id);
  box.innerHTML = '';
  const h = document.createElement('h2'); h.className = 'ssqhead'; box.appendChild(h);
  const t = document.createElement('table'); t.className = 'ssq';
  const thead = document.createElement('tr');
  for (let c = 0; c < 6; c++) thead.appendChild(document.createElement('th'));
  t.appendChild(thead);
  SSQ_ITEMS.forEach((_, i) => {
    const tr = document.createElement('tr');
    const tdN = document.createElement('td'); tdN.textContent = String(i + 1); tr.appendChild(tdN);
    const tdS = document.createElement('td'); tdS.className = 'sym'; tr.appendChild(tdS);
    for (let v = 0; v < 4; v++) {
      const td = document.createElement('td'); td.className = 'opt';
      const r = document.createElement('input'); r.type = 'radio'; r.name = id + '_' + i; r.value = v;
      td.appendChild(r); tr.appendChild(td);
    }
    t.appendChild(tr);
  });
  const wrap = document.createElement('div'); wrap.className = 'scroll'; wrap.appendChild(t); box.appendChild(wrap);
  const notes = document.createElement('div'); notes.className = 'ssqnotes'; box.appendChild(notes);
  const out = document.createElement('div'); out.className = 'ssqscore'; out.id = id + '_score';
  box.appendChild(out);
  const clr = document.createElement('button'); clr.className = 'sec ssqclear'; clr.type = 'button';
  clr.onclick = () => { box.querySelectorAll('input[type=radio]').forEach(r => r.checked = false); delete ssqTime[id]; out.textContent = fmtSSQ(readSSQ(id)); };
  box.appendChild(clr);
  box.addEventListener('change', () => { ssqTime[id] = new Date().toISOString(); out.textContent = fmtSSQ(readSSQ(id)); });
  applySSQLang(id);
}
function applySSQLang(id) { // 只换文字，已选的答案保留
  const L = SSQ_TEXT[ssqLang], box = document.getElementById(id);
  box.querySelector('.ssqhead').textContent = id === 'ssqPre' ? L.pre : L.post;
  const ths = box.querySelectorAll('th');
  ['#', L.symptom, ...L.levels.map((l, v) => `${v}\n${l}`)].forEach((txt, c) => ths[c].textContent = txt);
  box.querySelectorAll('td.sym').forEach((td, i) => td.textContent = SSQ_ITEMS[i][ssqLang]);
  box.querySelectorAll('input[type=radio]').forEach(r => {
    const i = +r.name.split('_').pop(); r.setAttribute('aria-label', `${SSQ_ITEMS[i][ssqLang]}: ${r.value} ${L.levels[r.value]}`);
  });
  box.querySelector('.ssqnotes').textContent = L.notes.join('\n');
  box.querySelector('.ssqclear').textContent = L.clear;
  box.querySelector('.ssqscore').textContent = fmtSSQ(readSSQ(id));
}
function setSSQLang(lang) {
  ssqLang = lang; try { localStorage.setItem('preadapt_ssq_lang', lang); } catch {}
  const L = SSQ_TEXT[lang];
  document.getElementById('ssqTitle').textContent = L.title;
  document.getElementById('ssqInstr').textContent = L.instr;
  document.getElementById('ssqSource').textContent = L.source;
  document.querySelectorAll('#ssqLang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang ? 'true' : 'false'));
  ['ssqPre', 'ssqPost'].forEach(applySSQLang);
}
function readSSQ(id) {
  const items = SSQ_ITEMS.map((_, i) => {
    const r = document.querySelector(`input[name="${id}_${i}"]:checked`);
    return r ? +r.value : null;
  });
  const answered = items.filter(v => v !== null).length;
  let n = 0, o = 0, d = 0;
  items.forEach((v, i) => { const k = SSQ_ITEMS[i].k; v = v || 0; if (k.includes('N')) n += v; if (k.includes('O')) o += v; if (k.includes('D')) d += v; });
  return { items, answered, complete: answered === SSQ_ITEMS.length, filledUtc: ssqTime[id] || '', language: ssqLang,
    N_raw: n, O_raw: o, D_raw: d, N: +(n * 9.54).toFixed(2), O: +(o * 7.58).toFixed(2), D: +(d * 13.92).toFixed(2), TS: +((n + o + d) * 3.74).toFixed(2) };
}
function fmtSSQ(s) {
  const L = SSQ_TEXT[ssqLang], sub = { en: ['Nausea', 'Oculomotor', 'Disorientation', 'Total score'], zh: ['恶心', '眼动', '定向障碍', '总分'], fr: ['Nausée', 'Oculomoteur', 'Désorientation', 'Score total'] }[ssqLang];
  return `${L.answered} ${s.answered}/16${s.complete ? '' : ` (${L.incomplete})`}\n` +
    `${sub[0]} N = ${s.N.toFixed(2)}　${sub[1]} O = ${s.O.toFixed(2)}　${sub[2]} D = ${s.D.toFixed(2)}　${sub[3]} TS = ${s.TS.toFixed(2)}`;
}
function ssqRows() {
  const cond = log.meta.condition || P.cond;
  return [['pre', 'ssqPre'], ['post', 'ssqPost']].map(([tp, id]) => {
    const s = readSSQ(id);
    const row = { participant: P.pid, session: P.session, condition: cond, timepoint: tp, ssq_language: ssqLang, filled_utc: s.filledUtc, answered: s.answered };
    SSQ_ITEMS.forEach(({ en }, i) => { row[`Q${i + 1}_${en.replace(/\*/g, '').replace(/[^A-Za-z]+/g, '_').replace(/_+$/, '')}`] = s.items[i] ?? ''; });
    Object.assign(row, { N_raw: s.N_raw, O_raw: s.O_raw, D_raw: s.D_raw, N: s.N, O: s.O, D: s.D, TS: s.TS });
    return row;
  });
}
function paramRows() {
  return SCHEMA.map(([key, label, def, type, help, group]) => ({ group, key, label, value: P[key], default: def, note: help }));
}

// ------------------------------------------------------------------ 随机数
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ------------------------------------------------------------------ three.js 基础
const canvas = document.getElementById('c3d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(90, 1, 0.05, 400);
const rig = new THREE.Group(); rig.add(camera); scene.add(rig);
const world = new THREE.Group(); scene.add(world);
function onResize() { const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
window.addEventListener('resize', onResize); onResize();

// ------------------------------------------------------------------ 隧道场景
let curve = null, curveLen = 0, segStarts = [];
function checkerTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const n = 8, s = 256 / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    g.fillStyle = (x + y) % 2 ? '#f2f2f2' : '#151515'; g.fillRect(x * s, y * s, s, s);
  }
  g.fillStyle = '#e23b2e'; g.fillRect(0, 0, 256, 10);
  g.fillStyle = '#2e7de2'; g.fillRect(0, 128, 256, 10);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function buildWorld() {
  world.clear();
  const rnd = mulberry32(P.seed * 7919 + 13);
  const pts = []; const step = 20;
  const nSeg = Math.max(1, P.nSegments);
  const segSpacing = 160;
  const totalLen = 120 + nSeg * segSpacing + 300;
  const nPts = Math.ceil(totalLen / step) + 2;
  let x = 0, y = 0;
  for (let i = 0; i < nPts; i++) {
    if (i > 2) { x += (rnd() * 2 - 1) * P.bend; y += (rnd() * 2 - 1) * P.bend * 0.5; x *= 0.85; y *= 0.85; }
    pts.push(new THREE.Vector3(x, y, -i * step));
  }
  curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
  curve.arcLengthDivisions = nPts * 40;
  curveLen = curve.getLength();
  segStarts = Array.from({ length: nSeg }, (_, k) => 120 + k * segSpacing);

  const tex = checkerTexture();
  tex.repeat.set(Math.round(curveLen / 4), 6);
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, Math.round(curveLen * 1.5), P.tunnelR, 24, false),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })
  );
  world.add(tube);

  // 光环
  const nRings = Math.floor(curveLen / Math.max(1, P.ringEvery));
  const ringGeo = new THREE.TorusGeometry(P.tunnelR * 0.93, 0.07, 6, 32);
  const rings = new THREE.InstancedMesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), nRings);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  const palette = [0xffd23f, 0x3fe0ff, 0xff4f8b];
  for (let i = 0; i < nRings; i++) {
    const u = (i * P.ringEvery) / curveLen;
    const p = curve.getPointAt(u), tg = curve.getTangentAt(u);
    q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tg);
    m.compose(p, q, new THREE.Vector3(1, 1, 1));
    rings.setMatrixAt(i, m); rings.setColorAt(i, col.setHex(palette[i % 3]));
  }
  world.add(rings);

  // 漂浮方块（视差）
  const nBox = Math.floor(curveLen / 2);
  const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), new THREE.MeshBasicMaterial({ color: 0xffffff }), nBox);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < nBox; i++) {
    const u = rnd();
    const p = curve.getPointAt(u), tg = curve.getTangentAt(u);
    const side = new THREE.Vector3().crossVectors(tg, up).normalize();
    const up2 = new THREE.Vector3().crossVectors(side, tg).normalize();
    const a = rnd() * Math.PI * 2, r = P.tunnelR * (0.55 + 0.35 * rnd());
    p.addScaledVector(side, Math.cos(a) * r).addScaledVector(up2, Math.sin(a) * r);
    q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6));
    const s = 0.6 + rnd() * 1.2;
    m.compose(p, q, new THREE.Vector3(s, s, s));
    boxes.setMatrixAt(i, m); boxes.setColorAt(i, col.setHSL(rnd(), 0.8, 0.55));
  }
  world.add(boxes);
  scene.fog = new THREE.Fog(0x000000, P.fogFar * 0.25, P.fogFar);
  world.visible = false;
}

// 路径位姿
const _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0);
function pathPose(s, outPos, outQuat) {
  const u = THREE.MathUtils.clamp(s / curveLen, 0, 0.999);
  curve.getPointAt(u, outPos);
  const tg = curve.getTangentAt(u);
  _m.lookAt(outPos, outPos.clone().add(tg), _up);
  outQuat.setFromRotationMatrix(_m);
}

// ------------------------------------------------------------------ 致晕飞行
const flight = { active: false, t: 0, s: 0, s0: 0, seg: 0, v: 0, roll: 0, yaw: 0, pitch: 0 };
const _pp = new THREE.Vector3(), _pq = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q2 = new THREE.Quaternion();
const TAU = Math.PI * 2, D2R = Math.PI / 180;
function pulseTimes() { return String(P.pulseTimes).split(/[,，\s]+/).map(Number).filter(v => isFinite(v)); }
function placeRigAtSegment(seg) {
  flight.seg = seg; flight.s0 = segStarts[seg % segStarts.length]; flight.s = 0; flight.t = 0;
  pathPose(flight.s0, _pp, _pq);
  rig.position.copy(_pp); rig.quaternion.copy(_pq);
}
function speedAt(t) {
  let v = P.speed * (1 + P.speedOscA * Math.sin(TAU * P.speedOscF * t));
  for (const tk of pulseTimes()) v += P.pulseDv * Math.exp(-(((t - tk) / Math.max(0.01, P.pulseW)) ** 2));
  return Math.max(0, v);
}
function noise3(t, f, k) { // 可复现的伪噪声（3 个不可公约正弦和）
  return (Math.sin(TAU * f * t + k) + Math.sin(TAU * f * 1.618 * t + 2.1 * k) * 0.6 + Math.sin(TAU * f * 2.718 * t + 3.7 * k) * 0.4) / 2;
}
function updateFlight(dt) {
  const t = flight.t;
  flight.v = speedAt(t);
  flight.s += flight.v * dt;
  const ramp = P.rampIn > 0 ? Math.min(1, t / P.rampIn) : 1;
  flight.roll = P.rollA * Math.sin(TAU * P.rollF * t) * ramp;
  flight.yaw = P.yawA * Math.sin(TAU * P.yawF * t) * ramp;
  flight.pitch = P.pitchA * Math.sin(TAU * P.pitchF * t) * ramp;
  const jr = P.jitRot * ramp, jp = P.jitPos * ramp;
  pathPose(flight.s0 + flight.s, _pp, _pq);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(_pq);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(_pq);
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(_pq);
  _pp.addScaledVector(right, P.swayA * Math.sin(TAU * P.swayF * t) * ramp + jp * noise3(t, P.jitF, 1))
     .addScaledVector(up, P.bobA * Math.sin(TAU * P.bobF * t) * ramp + jp * noise3(t, P.jitF, 2))
     .addScaledVector(fwd, jp * noise3(t, P.jitF, 3));
  _e.set((flight.pitch + jr * noise3(t, P.jitF, 4)) * D2R, (flight.yaw + jr * noise3(t, P.jitF, 5)) * D2R, (flight.roll + jr * noise3(t, P.jitF, 6)) * D2R, 'YXZ');
  _q2.setFromEuler(_e);
  rig.position.copy(_pp);
  rig.quaternion.copy(_pq).multiply(_q2);
  flight.t += dt;
}

// ------------------------------------------------------------------ Dots
const dots = { active: false, mesh: null, n: 0, pos: null, diam: null, phase: null, gray: null, mode: 'Static', t: 0, group: new THREE.Group(), gateOn: false };
scene.add(dots.group);
function buildDots() {
  if (dots.mesh) { dots.group.remove(dots.mesh); dots.mesh.geometry.dispose(); }
  const n = Math.max(1, P.nDots);
  dots.n = n;
  dots.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), n);
  dots.mesh.frustumCulled = false;
  dots.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dots.pos = new Float32Array(n * 3); dots.diam = new Float32Array(n); dots.phase = new Float32Array(n); dots.gray = new Float32Array(n);
  for (let i = 0; i < n; i++) { dots.gray[i] = i % 2 ? 0.30 : 0.75; dots.mesh.setColorAt(i, new THREE.Color(0, 0, 0)); }
  dots.mesh.visible = false;
  dots.group.add(dots.mesh);
}
function sampleDir(out) {
  const cMax = Math.cos(P.cone * D2R), cMin = Math.cos(Math.min(P.exclusion, P.cone - 0.1) * D2R);
  const ct = cMax + (cMin - cMax) * Math.random(), st = Math.sqrt(Math.max(0, 1 - ct * ct)), ph = Math.random() * TAU;
  out[0] = st * Math.cos(ph); out[1] = st * Math.sin(ph); out[2] = -ct; // -Z = 前方
}
const _d = [0, 0, 0];
// 重生：只换方向和距离，保留该点的物理大小和透明度相位（两个方向严格对称）
function placeDot(i, r) {
  sampleDir(_d);
  dots.pos[i * 3] = _d[0] * r; dots.pos[i * 3 + 1] = _d[1] * r; dots.pos[i * 3 + 2] = _d[2] * r;
}
// 生成：位置 + 大小（生成时视角 0.10–0.20°，之后物理大小不变）
function spawnDot(i, r) {
  placeDot(i, r);
  const ang = (P.sizeMin + Math.random() * (P.sizeMax - P.sizeMin)) * (1 + (Math.random() * 2 - 1) * P.sizeJit);
  dots.diam[i] = 2 * r * Math.tan(0.5 * ang * D2R);
}
function startDots(mode) {
  dots.mode = mode; dots.t = 0; dots.active = true;
  const head = headWorld();
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(rig.quaternion); fwd.y = 0;
  if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
  fwd.normalize();
  dots.group.position.copy(head.pos);
  dots.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), fwd);
  const a3 = P.rMin ** 3, b3 = P.rMax ** 3;
  for (let i = 0; i < dots.n; i++) {
    spawnDot(i, Math.cbrt(Math.random() * (b3 - a3) + a3));
    dots.phase[i] = Math.random() * P.envT;
  }
}
function stopDots() { dots.active = false; dots.mesh.visible = false; dots.gateOn = false; }
const _dm = new THREE.Matrix4(), _dv = new THREE.Vector3(), _ds = new THREE.Vector3(), _dq = new THREE.Quaternion(), _dc = new THREE.Color();
function updateDots(dt, frameNo) {
  if (!dots.active) return;
  const desk = state.desktop && !renderer.xr.isPresenting;
  const deskScale = desk ? Math.max(1, P.deskDotScale) : 1;
  const t = dots.t, sp = dots.mode === 'Approaching' ? -P.dotSpeed : dots.mode === 'Receding' ? P.dotSpeed : 0;
  for (let i = 0; i < dots.n; i++) {
    const k = i * 3;
    let x = dots.pos[k], y = dots.pos[k + 1], z = dots.pos[k + 2];
    if (sp !== 0) {
      const r = Math.hypot(x, y, z) || 1e-5, f = (r + sp * dt) / r;
      x *= f; y *= f; z *= f;
      dots.pos[k] = x; dots.pos[k + 1] = y; dots.pos[k + 2] = z;
      const rn = r + sp * dt;
      // 两个方向都限制在 [rMin, rMax]：靠近 rMax→rMin，远离 rMin→rMax，越界的部分带到另一端
      if (sp < 0 && rn < P.rMin) placeDot(i, P.rMax - (P.rMin - rn));
      else if (sp > 0 && rn > P.rMax) placeDot(i, P.rMin + (rn - P.rMax));
      x = dots.pos[k]; y = dots.pos[k + 1]; z = dots.pos[k + 2];
    }
    const ph = (((t - dots.phase[i]) % P.envT) + P.envT) % P.envT / P.envT;
    const a = Math.sin(Math.PI * ph) ** 2; // sin² 包络
    // 黑背景上 alpha 混合 = 颜色 × alpha，所以直接缩放亮度
    const g = dots.gray[i] * a;
    const sc = a > 0.002 ? dots.diam[i] * deskScale : 0;
    _dm.compose(_dv.set(x, y, z), _dq, _ds.set(sc, sc, sc));
    dots.mesh.setMatrixAt(i, _dm);
    dots.mesh.setColorAt(i, _dc.setRGB(g, g, g, THREE.SRGBColorSpace));
  }
  dots.mesh.instanceMatrix.needsUpdate = true;
  dots.mesh.instanceColor.needsUpdate = true;
  const gateN = Math.max(1, P.gateN);
  dots.gateOn = (frameNo % gateN) === 0;
  dots.mesh.visible = dots.gateOn;
  dots.t += dt;
}

// 注视点
const fixation = new THREE.Group();
{
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  // 单位尺寸，显示时按 fixSize 缩放
  fixation.add(new THREE.Mesh(new THREE.BoxGeometry(1, 0.15, 0.15), mat));
  fixation.add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 1, 0.15), mat));
  fixation.visible = false; scene.add(fixation);
}
function showFixation(on) {
  if (on) {
    const h = headWorld();
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(rig.quaternion); fwd.y = 0; fwd.normalize();
    const fd = Math.max(0.3, P.fixDist || (P.rMin + P.rMax) / 2);
    fixation.position.copy(h.pos).addScaledVector(fwd, fd);
    fixation.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), fwd);
    const L = 2 * fd * Math.tan(0.5 * Math.max(0.1, P.fixSize) * D2R);
    fixation.scale.setScalar(L);
  }
  fixation.visible = on;
}

// ------------------------------------------------------------------ VR 面板（打分 / 提示）
const panel = (() => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, fog: false }));
  mesh.renderOrder = 999; mesh.visible = false; scene.add(mesh);
  const font = (px, w = 500) => `${w} ${px}px system-ui, "Noto Sans CJK SC", "Microsoft YaHei", sans-serif`;
  function bg() { g.clearRect(0, 0, 1024, 512); g.fillStyle = 'rgba(18,20,26,0.96)'; g.beginPath(); g.roundRect(4, 4, 1016, 504, 28); g.fill(); }
  function place() {
    const h = headWorld();
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(h.quat); fwd.y = 0;
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
    fwd.normalize();
    mesh.position.copy(h.pos).addScaledVector(fwd, 1.4);
    mesh.lookAt(h.pos);
  }
  return {
    message(lines) {
      bg(); g.fillStyle = '#e8eaee'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const sp = lines.length > 5 ? 54 : 64;
      lines.forEach((l, i) => {
        const head = i < 2 && lines.length > 2; // 前两行是中英文标题
        g.font = font(head ? (i === 0 ? 42 : 32) : 27, head ? 700 : 400);
        g.fillStyle = head ? '#e8eaee' : (i % 2 === 0 ? '#e8eaee' : '#9aa1ad');
        g.fillText(l, 512, 256 + (i - (lines.length - 1) / 2) * sp);
      });
      tex.needsUpdate = true; place(); mesh.visible = true;
    },
    fms(v) {
      bg(); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#e8eaee'; g.font = font(38, 700); g.fillText('现在有多恶心 / 不舒服？', 512, 50);
      g.fillStyle = '#9aa1ad'; g.font = font(28, 500); g.fillText('How sick or uncomfortable do you feel right now?', 512, 92);
      g.font = font(84, 800); g.fillStyle = '#4fb3e8'; g.fillText(String(v), 512, 170);
      const x0 = 72, w = 880, y = 270;
      for (let i = 0; i <= 20; i++) {
        const x = x0 + w * i / 20;
        g.fillStyle = i <= v ? (i >= 15 ? '#ff7a1a' : '#4fb3e8') : '#3a404c';
        g.fillRect(x - 15, y - 22, 30, 44);
        g.fillStyle = '#9aa1ad'; g.font = font(22);
        if (i % 5 === 0) g.fillText(String(i), x, y + 50);
      }
      g.font = font(24); g.fillStyle = '#9aa1ad'; g.textAlign = 'left';
      g.fillText('0 = 完全没有不适', x0 - 15, 365); g.fillText('No sickness at all', x0 - 15, 395);
      g.textAlign = 'right'; g.fillText('20 = 非常恶心，快要吐了', x0 + w + 15, 365); g.fillText('Frank sickness', x0 + w + 15, 395);
      g.textAlign = 'center'; g.fillStyle = '#cfd3da'; g.font = font(25);
      g.fillText('摇杆左右调整，扣扳机确认', 512, 445); g.fillText('Thumbstick left/right to adjust, trigger to confirm', 512, 478);
      tex.needsUpdate = true; mesh.visible = true;
    },
    choice(q, opts, sel, footer) {
      bg(); g.textAlign = 'center'; g.textBaseline = 'middle';
      const [qc, qe] = q.split('\n');
      g.fillStyle = '#e8eaee'; g.font = font(38, 700); g.fillText(qc, 512, 75);
      if (qe) { g.fillStyle = '#9aa1ad'; g.font = font(28, 500); g.fillText(qe, 512, 118); }
      opts.forEach((o, i) => {
        const x = 512 + (i - (opts.length - 1) / 2) * 300;
        const [oc, oe] = o.split('\n');
        g.fillStyle = i === sel ? '#4fb3e8' : '#2a2f3a'; g.beginPath(); g.roundRect(x - 130, 180, 260, 130, 18); g.fill();
        g.fillStyle = i === sel ? '#04121c' : '#e8eaee'; g.font = font(36, 700); g.fillText(oc, x, 228);
        if (oe) { g.font = font(26, 500); g.fillText(oe, x, 272); }
      });
      g.font = font(25); g.fillStyle = '#cfd3da';
      const [f1, f2] = footer || ['摇杆左右选择，扣扳机确认', 'Thumbstick left/right to choose, trigger to confirm'];
      g.fillText(f1, 512, 400); g.fillText(f2, 512, 435);
      tex.needsUpdate = true; mesh.visible = true;
    },
    place,
    hide() { mesh.visible = false; },
  };
})();

// ------------------------------------------------------------------ 输入（XR 手柄 + 键盘）
const input = { confirm: false, stopReq: false, stepDir: 0, keys: new Set(), prev: {}, holdT: 0, lastDir: 0 };
window.addEventListener('keydown', e => {
  if (!document.body.classList.contains('running')) return;
  input.keys.add(e.code);
  if (e.code === 'Enter' || e.code === 'Space') input.confirm = true;
  if (e.code === 'Escape') requestAbort('experimenter_key');
  if (e.code === 'KeyB') input.stopReq = true;
  if (e.code === 'ArrowDown') input.down = true;
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') input.stepDir += e.code === 'ArrowLeft' ? -1 : 1;
  e.preventDefault();
});
function pollXRInput(dt) {
  const session = renderer.xr.getSession();
  let x = 0, yv = 0, trig = false, bBtn = false;
  if (session) for (const src of session.inputSources) {
    const gp = src.gamepad; if (!gp) continue;
    const ax = gp.axes.length >= 4 ? gp.axes[2] : (gp.axes[0] || 0);
    const ay = gp.axes.length >= 4 ? gp.axes[3] : (gp.axes[1] || 0);
    if (Math.abs(ax) > Math.abs(x)) x = ax;
    if (Math.abs(ay) > Math.abs(yv)) yv = ay;
    if (gp.buttons[0]?.pressed) trig = true;                      // 扳机
    if (gp.buttons[4]?.pressed) trig = true;                      // A / X 也可确认
    if (gp.buttons[5]?.pressed) bBtn = true;                      // B / Y = 被试要求停止
  }
  if (trig && !input.prev.trig) input.confirm = true;
  if (bBtn && !input.prev.b) input.stopReq = true;
  input.prev.trig = trig; input.prev.b = bBtn;
  const dir = x > 0.6 ? 1 : x < -0.6 ? -1 : 0;
  if (dir !== 0) {
    if (dir !== input.lastDir) { input.stepDir = dir; input.holdT = 0; }
    else { input.holdT += dt; if (input.holdT > 0.4) { input.stepDir = dir; input.holdT = 0.4 - 0.15; } }
  }
  input.lastDir = dir;
  const down = yv > 0.6 && Math.abs(x) < 0.5;                     // 摇杆向下（xr-standard：+y = 下）
  if (down && !input.prev.down) input.down = true;
  input.prev.down = down;
}
function consumeDown() { const d = input.down; input.down = false; return d; }
function consumeConfirm() { const c = input.confirm; input.confirm = false; return c; }
function consumeStep() { const s = input.stepDir; input.stepDir = 0; return s; }

// ------------------------------------------------------------------ 头部位姿
const _hp = new THREE.Vector3(), _hq = new THREE.Quaternion();
function headWorld() { camera.updateMatrixWorld(true); camera.getWorldPosition(_hp); camera.getWorldQuaternion(_hq); return { pos: _hp.clone(), quat: _hq.clone() }; }

// ------------------------------------------------------------------ 记录
const log = { trials: [], frames: [], events: [], mae: [], meta: {} };
const state = { trial: 0, phase: 'idle', now: 0, frame: 0, aborted: false, abortReason: '', running: false, desktop: false, previewOnly: false };
function nowS() { return state.now / 1000; }
function logEvent(name, info = '') { log.events.push({ t: nowS().toFixed(4), utc: new Date().toISOString(), trial: state.trial, event: name, info }); }
function setPhase(p) { state.phase = p; logEvent('phase', p); }
function requestAbort(reason) { if (!state.aborted && state.running) { state.aborted = true; state.abortReason = reason; logEvent('abort', reason); } }
function logFrame() {
  if (!state.running) return;
  const h = headWorld();
  const e = new THREE.Euler().setFromQuaternion(rig.quaternion, 'YXZ');
  log.frames.push([
    nowS().toFixed(4), state.frame, state.trial, state.phase,
    h.pos.x.toFixed(4), h.pos.y.toFixed(4), h.pos.z.toFixed(4),
    h.quat.x.toFixed(5), h.quat.y.toFixed(5), h.quat.z.toFixed(5), h.quat.w.toFixed(5),
    rig.position.x.toFixed(3), rig.position.y.toFixed(3), rig.position.z.toFixed(3),
    (e.x / D2R).toFixed(2), (e.y / D2R).toFixed(2), (e.z / D2R).toFixed(2),
    flight.active ? flight.v.toFixed(3) : '', flight.active ? flight.roll.toFixed(2) : '', flight.active ? flight.yaw.toFixed(2) : '',
    dots.active ? (dots.gateOn ? 1 : 0) : '',
  ].join(','));
}
const FRAME_HEADER = 't,frame,trial,phase,head_x,head_y,head_z,head_qx,head_qy,head_qz,head_qw,rig_x,rig_y,rig_z,rig_pitch,rig_yaw,rig_roll,flight_speed,flight_roll_cmd,flight_yaw_cmd,dots_drawn';
function toCSV(rows) {
  if (!rows.length) return '';
  const keys = Object.keys(rows[0]);
  const esc = v => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return keys.join(',') + '\n' + rows.map(r => keys.map(k => esc(r[k])).join(',')).join('\n') + '\n';
}
function fileBase() { const c = log.meta.condition || P.cond; const ts = (log.meta.startUtc || new Date().toISOString()).replace(/[:.]/g, '-'); return `${P.pid}_S${P.session}_${c}_${ts}`; }
function backupTrials() { try { localStorage.setItem('preadapt_last_trials', JSON.stringify({ meta: log.meta, trials: log.trials, events: log.events })); } catch {} }
function download(name, text, type = 'text/csv') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
async function uploadAll() { // 若由 server.py 提供页面，自动保存到电脑的 data/ 目录
  log.meta.ssqPost = readSSQ('ssqPost');
  const files = { 'mae_test.csv': toCSV(log.maeTest || []), 'ssq.csv': '\ufeff' + toCSV(ssqRows()), 'params.csv': '\ufeff' + toCSV(paramRows()), 'trials.csv': toCSV(log.trials), 'frames.csv': FRAME_HEADER + '\n' + log.frames.join('\n') + '\n', 'events.csv': toCSV(log.events), 'mae.csv': toCSV(log.mae), 'session.json': JSON.stringify(log.meta, null, 2) };
  let ok = 0;
  for (const [suffix, text] of Object.entries(files)) {
    if (!text) continue;
    try { const r = await fetch('save?name=' + encodeURIComponent(fileBase() + '_' + suffix), { method: 'POST', body: text }); if (r.ok) ok++; } catch {}
  }
  return ok;
}

// ------------------------------------------------------------------ 帧循环 / 等待
const waiters = [];
function waitUntil(fn) { return new Promise(res => waiters.push({ fn, res })); }
function waitSec(s) { const end = state.now + s * 1000; return waitUntil(() => state.now >= end || state.aborted); }
let lastT = null;
renderer.setAnimationLoop((time) => {
  if (lastT === null) lastT = time;
  const dt = Math.min(0.1, Math.max(0, (time - lastT) / 1000)); lastT = time;
  state.now = time; state.frame++;
  pollXRInput(dt);
  if (state.running && input.stopReq) { input.stopReq = false; requestAbort('participant_button'); }
  if (flight.active) updateFlight(dt);
  updateDots(dt, state.frame);
  czUpdate(dt);
  if (state.desktop && !renderer.xr.isPresenting) {
    // 桌面模式：鼠标拖动转头
    camera.rotation.set(mouse.pitch, mouse.yaw, 0, 'YXZ');
  }
  renderer.render(scene, camera);
  logFrame();
  for (let i = waiters.length - 1; i >= 0; i--) if (waiters[i].fn()) { const w = waiters.splice(i, 1)[0]; w.res(); }
  if (state.running) hud.textContent = `trial ${state.trial}/${P.nTrials} · ${state.phase} · ${log.meta.condition || ''} · ${flight.active ? flight.v.toFixed(1) + ' m/s' : ''}`;
});
const hud = document.getElementById('hud');
const mouse = { yaw: 0, pitch: 0, down: false };
canvas.addEventListener('pointerdown', e => { mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY; });
window.addEventListener('pointerup', () => mouse.down = false);
window.addEventListener('pointermove', e => {
  if (!mouse.down) return;
  mouse.yaw -= (e.clientX - mouse.x) * 0.004; mouse.pitch = THREE.MathUtils.clamp(mouse.pitch - (e.clientY - mouse.y) * 0.004, -1.4, 1.4);
  mouse.x = e.clientX; mouse.y = e.clientY;
});

// ------------------------------------------------------------------ Czuba et al. (2011) 复刻刺激（双眼分视、头部锁定的立体镜）
// 每个点在两眼中各画一次（three.js WebXR：layer 1 = 左眼，layer 2 = 右眼），
// 只改变两眼图像的水平相对位置（视差），点的视角大小不变 —— 纯双眼 3D 运动线索（CD + IOVD），没有 looming。
// 视差 δ > 0 = 非交叉（比注视平面远）。靠近 = δ 减小。单眼速度 v → dδ/dt = 2v。
const CZ_LIGHT = 1.0, CZ_DARK = 0.55 / 124.25, CZ_GRAY = 61.40 / 124.25; // Czuba 的亮度比（线性）
const cz = {
  group: new THREE.Group(), L: null, R: null, noiseOuter: null, noiseInner: null, fix: null,
  n: 0, x: null, y: null, d: null, age: null, life: null, sig: null,
  mode: 'off', dir: 0, coh: 0, built: false,
};
camera.add(cz.group);
cz.group.visible = false;
const ARCMIN = Math.PI / (180 * 60);

function czNoiseTexture(size, alphaFn, seed) {
  const rnd = mulberry32(seed);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); const img = g.createImageData(size, size);
  const acc = new Float32Array(size * size);
  let amp = 1, total = 0;
  for (let cells = 4; cells <= size; cells *= 2) { // 1/f：频率加倍，振幅减半
    const grid = new Float32Array((cells + 1) * (cells + 1)).map(() => rnd() * 2 - 1);
    const s = size / cells;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const gx = x / s, gy = y / s, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
      const i = y0 * (cells + 1) + x0;
      const v = (grid[i] * (1 - fx) + grid[i + 1] * fx) * (1 - fy) + (grid[i + cells + 1] * (1 - fx) + grid[i + cells + 2] * fx) * fy;
      acc[y * size + x] += v * amp;
    }
    total += amp; amp *= 0.62;
  }
  for (let i = 0; i < size * size; i++) {
    const lin = Math.min(1, Math.max(0, CZ_GRAY * (1 + 0.9 * acc[i] / total * 1.6)));
    const srgb = lin <= 0.0031308 ? 12.92 * lin : 1.055 * Math.pow(lin, 1 / 2.4) - 0.055;
    const v = Math.round(srgb * 255);
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = alphaFn((i % size) / size - 0.5, Math.floor(i / size) / size - 0.5) ? 255 : 0;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter;
  return t;
}

function czBuild() {
  cz.group.clear();
  const D = P.czPlane, tan = a => D * Math.tan(a * D2R);
  // 1/f 噪声：外围（> czSurround°）和注视点周围（< czCenter°），零视差（就在注视平面上）
  const W = 2 * D * Math.tan(65 * D2R);
  const outerTex = czNoiseTexture(1024, (u, v) => Math.atan(Math.hypot(u, v) * W / D) / D2R >= P.czSurround, P.seed + 11);
  cz.noiseOuter = new THREE.Mesh(new THREE.PlaneGeometry(W, W), new THREE.MeshBasicMaterial({ map: outerTex, alphaTest: 0.5, fog: false }));
  cz.noiseOuter.position.z = -D;
  const Wi = 2 * tan(P.czCenter);
  const innerTex = czNoiseTexture(128, (u, v) => Math.hypot(u, v) <= 0.5, P.seed + 23);
  cz.noiseInner = new THREE.Mesh(new THREE.PlaneGeometry(Wi, Wi), new THREE.MeshBasicMaterial({ map: innerTex, alphaTest: 0.5, fog: false }));
  cz.noiseInner.position.z = -D + 0.0002;
  cz.group.add(cz.noiseOuter, cz.noiseInner);
  cz.noiseOuter.visible = cz.noiseInner.visible = !!P.czNoise;

  // 注视：亮点 + 0.5° 方框 + nonius 线（水平黑线、竖直红线，两半分别只给一只眼看）
  cz.fix = new THREE.Group(); cz.fix.position.z = -D + 0.0004;
  const lineW = tan(4 / 60), half = tan(P.czBox / 2);
  const mat = c => new THREE.MeshBasicMaterial({ color: c, fog: false });
  const white = mat(0xffffff), black = mat(0x000000), red = mat(0xff2020);
  const bar = (w, h, x, y, m, layer) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); b.position.set(x, y, 0); if (layer) b.layers.set(layer); cz.fix.add(b); };
  bar(2 * half + lineW, lineW, 0, half, white); bar(2 * half + lineW, lineW, 0, -half, white);
  bar(lineW, 2 * half, half, 0, white); bar(lineW, 2 * half, -half, 0, white);
  const nl = half * 0.75, gap = tan(0.08);
  bar(nl - gap, lineW, -(gap + nl) / 2, 0, black, 1); bar(nl - gap, lineW, (gap + nl) / 2, 0, black, 2);   // 水平：左半给左眼，右半给右眼
  bar(lineW, nl - gap, 0, (gap + nl) / 2, red, 1); bar(lineW, nl - gap, 0, -(gap + nl) / 2, red, 2);       // 竖直：上半给左眼，下半给右眼
  cz.fixMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const fd = new THREE.Mesh(new THREE.CircleGeometry(tan(P.czSize) / 2 * 1.4, 20), cz.fixMat); fd.position.z = 0.0001; cz.fix.add(fd);
  // 阶段 / 进度文字（零视差，放在点区域上方）
  const lc = document.createElement('canvas'); lc.width = 1024; lc.height = 160;
  cz.labelCtx = lc.getContext('2d'); cz.labelTex = new THREE.CanvasTexture(lc); cz.labelTex.colorSpace = THREE.SRGBColorSpace;
  const elev = Math.min(P.czSurround + 4, 40), lw = 2 * D * Math.tan(9 * D2R);
  cz.label = new THREE.Mesh(new THREE.PlaneGeometry(lw, lw * 160 / 1024), new THREE.MeshBasicMaterial({ map: cz.labelTex, transparent: true, depthTest: false, fog: false }));
  cz.label.position.set(0, D * Math.tan(elev * D2R), -D + 0.0006); cz.label.renderOrder = 998; cz.label.visible = false;
  cz.group.add(cz.label);
  cz.group.add(cz.fix);

  // 点：每只眼一个 InstancedMesh
  const area = (a, b) => b * b - a * a;
  const n = P.czKeepDensity ? Math.max(1, Math.round(80 * area(P.czEccMin, P.czEccMax) / area(2.5, 8))) : Math.max(1, P.czN); cz.n = n;
  const geo = new THREE.CircleGeometry(0.5, 16);
  const mk = layer => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), n); m.layers.set(layer); m.frustumCulled = false; m.position.z = -D + 0.0003; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m; };
  cz.L = mk(1); cz.R = mk(2);
  const col = new THREE.Color();
  for (let i = 0; i < n; i++) { const v = i % 2 ? CZ_DARK : CZ_LIGHT; col.setRGB(v, v, v); cz.L.setColorAt(i, col); cz.R.setColorAt(i, col); }
  cz.group.add(cz.L, cz.R);
  cz.x = new Float32Array(n); cz.y = new Float32Array(n); cz.d = new Float32Array(n);
  cz.age = new Float32Array(n); cz.life = new Float32Array(n); cz.sig = new Int8Array(n);
  cz.built = true;
}
function czPlace(i) { // 环形区域内面积均匀
  const a = P.czEccMin, b = P.czEccMax;
  const ecc = Math.sqrt(Math.random() * (b * b - a * a) + a * a) * D2R, ph = Math.random() * TAU;
  const r = P.czPlane * Math.tan(ecc);
  cz.x[i] = r * Math.cos(ph); cz.y[i] = r * Math.sin(ph);
}
function czRandomDisp() { return (Math.random() * 2 - 1) * P.czDisp * ARCMIN; }
// mode: 'fix'（只有注视和噪声）、'adapt'（dir: +1 靠近, -1 远离, 0 静止）、'test'（coh: -1..1，正 = 靠近）
function czStart(mode, opt = {}) {
  if (!cz.built) czBuild();
  cz.mode = mode; cz.dir = opt.dir ?? 0; cz.coh = opt.coh ?? 0;
  const n = cz.n, nSig = Math.round(Math.abs(cz.coh) * n);
  for (let i = 0; i < n; i++) {
    czPlace(i); cz.d[i] = czRandomDisp();
    cz.life[i] = mode === 'test' ? P.mtLife : Infinity;
    cz.age[i] = mode === 'test' ? Math.random() * P.mtLife : 0;
    cz.sig[i] = i < nSig ? 1 : 0;
  }
  cz.L.visible = cz.R.visible = mode !== 'fix';
  scene.background = P.czGray ? new THREE.Color().setRGB(CZ_GRAY, CZ_GRAY, CZ_GRAY) : new THREE.Color(0x000000);
  const deskS = state.desktop && !renderer.xr.isPresenting ? Math.max(1, P.deskDotScale / 3) : 1;
  cz.fix.scale.set(deskS, deskS, 1); cz.noiseInner.scale.set(deskS, deskS, 1);
  cz.group.visible = true;
  czUpdate(0);
}
function czCue(kind, text) { // 阶段文字（注视点颜色保持不变）
  if (!cz.built) return;
  if (!text) { cz.label.visible = false; return; }
  const g = cz.labelCtx; g.clearRect(0, 0, 1024, 160);
  g.fillStyle = 'rgba(18,20,26,0.85)'; g.beginPath(); g.roundRect(8, 8, 1008, 144, 24); g.fill();
  g.fillStyle = kind === 'test' ? '#30e060' : kind === 'respond' ? '#ffd23f' : '#e8eaee';
  g.font = '700 64px system-ui, "Noto Sans CJK SC", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 512, 82);
  cz.labelTex.needsUpdate = true; cz.label.visible = true;
}
let audioCtx = null;
function initAudio() { try { audioCtx ||= new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume?.(); } catch {} }
function beep(freq = 880, dur = 0.08) {
  if (!P.mtBeep || !audioCtx) return;
  try {
    const o = audioCtx.createOscillator(), gn = audioCtx.createGain(), t = audioCtx.currentTime;
    o.frequency.value = freq; gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.25, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn).connect(audioCtx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch {}
}
function czStop() { cz.mode = 'off'; cz.group.visible = false; if (cz.label) cz.label.visible = false; scene.background = new THREE.Color(0x000000); }
const _czm = new THREE.Matrix4(), _czp = new THREE.Vector3(), _czq = new THREE.Quaternion(), _czs = new THREE.Vector3();
function czUpdate(dt) {
  if (cz.mode === 'off' || cz.mode === 'fix') return;
  const D = P.czPlane, dmax = P.czDisp * ARCMIN, step = 2 * P.czSpeed * D2R * dt; // 两眼相反运动 → 视差变化率 = 2 × 单眼速度
  const desk = state.desktop && !renderer.xr.isPresenting;
  const size = D * Math.tan(P.czSize * D2R) * (desk ? Math.max(1, P.deskDotScale / 3) : 1);
  _czs.set(size, size, size);
  for (let i = 0; i < cz.n; i++) {
    let s = 0;
    if (cz.mode === 'adapt') s = -cz.dir;                              // 靠近：视差减小
    else s = cz.sig[i] ? -Math.sign(cz.coh) : (Math.random() < 0.5 ? -1 : 1); // 测试：信号点一致运动，噪声点随机游走
    cz.d[i] += s * step;
    if (cz.d[i] > dmax) { cz.d[i] -= 2 * dmax; czPlace(i); }            // 走出体积：绕到另一端并随机换位置
    else if (cz.d[i] < -dmax) { cz.d[i] += 2 * dmax; czPlace(i); }
    if (cz.mode === 'test') { cz.age[i] += dt; if (cz.age[i] >= cz.life[i]) { cz.age[i] -= cz.life[i]; czPlace(i); cz.d[i] = czRandomDisp(); } }
    const h = cz.d[i] * D / 2; // 每只眼在注视平面上的水平偏移
    _czm.compose(_czp.set(cz.x[i] - h, cz.y[i], 0), _czq, _czs); cz.L.setMatrixAt(i, _czm);
    _czm.compose(_czp.set(cz.x[i] + h, cz.y[i], 0), _czq, _czs); cz.R.setMatrixAt(i, _czm);
  }
  cz.L.instanceMatrix.needsUpdate = cz.R.instanceMatrix.needsUpdate = true;
}

// ------------------------------------------------------------------ 后效测试（motion nulling；Blake & Hiris 1993；Czuba et al. 2011）
function logisticFit(xs, ys) { // p = 1/(1+exp(-(a+bx)))，IRLS；返回 Czuba 式 shift α 和 slope β：p = 1/(1+exp(-2β(x+α)))
  let a = 0, b = 1;
  for (let it = 0; it < 50; it++) {
    let g0 = 0, g1 = 0, h00 = 1e-6, h01 = 0, h11 = 1e-6;
    for (let i = 0; i < xs.length; i++) {
      const p = 1 / (1 + Math.exp(-(a + b * xs[i]))), w = p * (1 - p);
      g0 += ys[i] - p; g1 += (ys[i] - p) * xs[i];
      h00 += w; h01 += w * xs[i]; h11 += w * xs[i] * xs[i];
    }
    const det = h00 * h11 - h01 * h01; if (Math.abs(det) < 1e-12) break;
    const da = (h11 * g0 - h01 * g1) / det, db = (h00 * g1 - h01 * g0) / det;
    a += da; b += db; b = Math.max(-200, Math.min(200, b));
    if (Math.abs(da) + Math.abs(db) < 1e-8) break;
  }
  const pse = b !== 0 ? -a / b : NaN;
  return { a, b, alpha: -pse, beta: b / 2, pse };
}
const MT_KEY = 'preadapt_mae_results_v1';
function mtLoad() { try { return JSON.parse(localStorage.getItem(MT_KEY) || '[]'); } catch { return []; } }
function mtSave(list) { try { localStorage.setItem(MT_KEY, JSON.stringify(list)); } catch {} }
const MT_BLOCK = { baseline: ['无适应基线', 'Baseline (no adaptation)'], Approaching: ['靠近适应', 'Toward adaptation'], Receding: ['远离适应', 'Away adaptation'] };

async function askToward() { // 左 = 靠近，右 = 远离，下 / 扳机 = 无法确定（若允许）
  const opts = P.mtUnsure ? ['← 靠近\nToward', '↓ 无法确定\nUnsure', '远离 →\nAway'] : ['← 靠近\nToward', '远离 →\nAway'];
  panel.place(); panel.choice('点在靠近还是远离？\nWere the dots moving toward or away?', opts, -1,
    P.mtUnsure ? ['摇杆向左 / 向右直接作答；向下或扣扳机 = 无法确定', 'Stick left / right answers directly; down or trigger = unsure']
               : ['摇杆向左 / 向右直接作答', 'Stick left / right answers directly']);
  consumeConfirm(); consumeStep(); consumeDown();
  const t0 = state.now; let res = null;
  await waitUntil(() => {
    if (state.aborted) { res = { toward: '', label: '', rt: '' }; return true; }
    const s = consumeStep(), d = consumeDown(), c = consumeConfirm();
    if (state.now - t0 < 150) return false;
    const rt = ((state.now - t0) / 1000).toFixed(3);
    if (s < 0) { res = { toward: 1, label: 'toward', rt }; return true; }
    if (s > 0) { res = { toward: 0, label: 'away', rt }; return true; }
    if (P.mtUnsure && (d || c)) { res = { toward: 0.5, label: 'unsure', rt }; return true; }
    return false;
  });
  panel.hide(); return res;
}

async function mtTrial(dir, coh, idx, total, tag) { // 一个 trial：top-up → ISI → 测试 → 作答
  const lab = t => P.mtLabels ? t : '';
  const rec = { coherence: coh };
  if (dir !== 0) { czStart('adapt', { dir }); czCue('adapt', lab(`适应 Adapt   ${tag}${idx}/${total}`)); }
  else { czStart('fix'); czCue('fix', lab(`准备 Get ready   ${tag}${idx}/${total}`)); }
  setPhase(tag ? 'mt_practice_topup' : 'mt_topup'); rec.t_topup = nowS().toFixed(4);
  await waitSec(P.mtTopUp); if (state.aborted) return null;
  czStart('fix'); czCue('fix', lab(`${tag}${idx}/${total}`)); setPhase(tag ? 'mt_practice_isi' : 'mt_isi');
  await waitSec(P.mtISI); if (state.aborted) return null;
  czStart('test', { coh }); czCue('test', lab('测试 Test')); beep(); setPhase(tag ? 'mt_practice_test' : 'mt_test'); rec.t_test = nowS().toFixed(4);
  await waitSec(P.mtTestDur); if (state.aborted) return null;
  czStart('fix'); czCue('respond', lab('请作答 Respond')); setPhase(tag ? 'mt_practice_response' : 'mt_response'); rec.t_response_on = nowS().toFixed(4);
  const r = await askToward();
  Object.assign(rec, { response_toward: r.toward, response: r.label, rt: r.rt });
  return rec;
}

async function mtInitialAdapt(dir, again) {
  if (dir === 0 || P.mtInitAdapt <= 0) return;
  czStart('fix'); czCue('fix', '');
  await waitConfirm([again ? '继续：先重新适应' : '开始：先适应', again ? 'Resume: adaptation first' : 'Start: adaptation first',
    `接下来 ${P.mtInitAdapt} s 只有运动的点，请一直盯住中央注视点`, `For ${P.mtInitAdapt} s you will see moving dots. Keep fixating the centre.`, '扣扳机开始 / Trigger to start', '']);
  setPhase('mt_init_adapt'); czStart('adapt', { dir }); czCue('adapt', P.mtLabels ? '适应 Adapt' : '');
  await waitSec(P.mtInitAdapt);
}

async function runMaeTest() {
  const block = P.mtBlock in MT_BLOCK ? P.mtBlock : 'baseline';
  const dir = block === 'Approaching' ? 1 : block === 'Receding' ? -1 : 0;
  const levels = String(P.mtCoh).split(/[,，\s]+/).map(Number).filter(v => isFinite(v) && v > 0).map(v => v / 100);
  let list = [];
  for (let r = 0; r < Math.max(1, P.mtReps); r++) for (const l of levels) list.push(l, -l);
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  Object.assign(log, { trials: [], frames: [], events: [], mae: [], maeTest: [] });
  state.running = true; state.aborted = false; state.trial = 0;
  log.meta = { version: VERSION, kind: 'mae_test', startUtc: new Date().toISOString(), condition: 'MAEtest-' + block, participant: P.pid, session: P.session,
    block, params: { ...P }, userAgent: navigator.userAgent, xr: renderer.xr.isPresenting, frameRate: renderer.xr.getSession()?.frameRate ?? null };
  placeRigAtSegment(0); showScene(false);
  czStart('fix'); czCue('fix', '');
  const respLine = P.mtUnsure ? ['作答：摇杆左 = 靠近，右 = 远离，下（或扳机）= 无法确定', 'Respond: stick left = toward, right = away, down (or trigger) = unsure']
                              : ['作答：摇杆左 = 靠近，右 = 远离（必须二选一）', 'Respond: stick left = toward, right = away (forced choice)'];
  await waitConfirm(['后效测试：' + MT_BLOCK[block][0], 'MAE test: ' + MT_BLOCK[block][1],
    '请全程盯住中央的注视点，不要看别处', 'Keep your eyes on the central fixation point throughout.', '扣扳机继续 / Trigger to continue', '']);
  await waitConfirm(['每个 trial 的顺序  Each trial', '',
    (dir !== 0 ? `① 适应 ${P.mtTopUp} s` : `① 准备 ${P.mtTopUp} s`) + ` → ② 空白 ${P.mtISI} s`,
    (dir !== 0 ? `(1) Adapt ${P.mtTopUp} s` : `(1) Get ready ${P.mtTopUp} s`) + ` → (2) blank ${P.mtISI} s`,
    `③ 测试 ${P.mtTestDur} s${P.mtBeep ? '（开始时“嘀”一声）' : ''} → ④ 作答`,
    `(3) Test ${P.mtTestDur} s${P.mtBeep ? ' (beep at onset)' : ''} → (4) respond`]);
  await waitConfirm(['只判断“测试”阶段的点', 'Judge only the dots during the test phase', respLine[0], respLine[1], '扣扳机继续 / Trigger to continue', '']);
  logEvent('mae_test_start', block);

  // 练习（无适应、95% 一致性、有反馈、不计入数据）
  if (P.mtPractice > 0) {
    await waitConfirm(['先做 ' + P.mtPractice + ' 个练习', `First, ${P.mtPractice} practice trials`, '练习会告诉你对错，正式测试不会', 'Practice gives feedback; the real test does not', '扣扳机开始 / Trigger to start', '']);
    for (let i = 0; i < P.mtPractice && !state.aborted; i++) {
      const coh = (i % 2 ? -1 : 1) * 0.95;
      const r = await mtTrial(0, coh, i + 1, P.mtPractice, '练习 Practice ');
      if (!r) break;
      log.events.push({ t: nowS().toFixed(4), utc: new Date().toISOString(), trial: -(i + 1), event: 'practice', info: `coh=${coh};resp=${r.response}` });
      const ok = (coh > 0 && r.response === 'toward') || (coh < 0 && r.response === 'away');
      czCue('fix', '');
      await waitConfirm([ok ? '正确 ✓' : (r.response === 'unsure' ? '无法确定' : '错误 ✗'), ok ? 'Correct' : (r.response === 'unsure' ? 'Unsure' : 'Incorrect'),
        `刚才的点在${coh > 0 ? '靠近' : '远离'}`, `The dots were moving ${coh > 0 ? 'toward you' : 'away'}`, '扣扳机继续 / Trigger to continue', '']);
    }
    if (!state.aborted) await waitConfirm(['练习结束，正式开始', 'Practice done. The test starts now.', '不再有对错反馈', 'No more feedback', '扣扳机继续 / Trigger to continue', '']);
  }

  await mtInitialAdapt(dir, false);
  for (let k = 0; k < list.length && !state.aborted; k++) {
    if (P.mtBreak > 0 && k > 0 && k % P.mtBreak === 0) {
      czStart('fix'); czCue('fix', ''); setPhase('mt_break');
      await waitConfirm(['休息一下', 'Take a short break', `已完成 ${k} / ${list.length}`, `${k} of ${list.length} done`, '准备好后扣扳机继续', 'Trigger when ready']);
      await mtInitialAdapt(dir, true);
    }
    state.trial = k + 1;
    const r = await mtTrial(dir, list[k], k + 1, list.length, '');
    if (!r) break;
    log.maeTest.push({ participant: P.pid, session: P.session, block, trial: k + 1, ...r });
  }
  czStop();
  const done = log.maeTest.filter(t => t.response_toward !== '');
  const fit = done.length >= 4 ? logisticFit(done.map(t => t.coherence), done.map(t => t.response_toward)) : null; // “无法确定”记 0.5
  const sure = done.filter(t => t.response !== 'unsure');
  const fitEx = sure.length >= 4 ? logisticFit(sure.map(t => t.coherence), sure.map(t => t.response_toward)) : null; // 剔除“无法确定”
  const nUnsure = done.length - sure.length;
  log.meta.endUtc = new Date().toISOString(); log.meta.trialsCompleted = done.length; log.meta.aborted = state.aborted; log.meta.abortReason = state.abortReason;
  log.meta.fit = fit ? { pse: fit.pse, alpha: fit.alpha, beta: fit.beta, unsure_scored: 0.5 } : null;
  log.meta.fitExcludingUnsure = fitEx ? { pse: fitEx.pse, alpha: fitEx.alpha, beta: fitEx.beta, n: sure.length } : null;
  log.meta.nUnsure = nUnsure;
  log.meta.unsureByCoherence = Object.fromEntries([...new Set(done.map(t => t.coherence))].sort((a, b) => a - b).map(c => [c, done.filter(t => t.coherence === c && t.response === 'unsure').length]));
  if (fit) { const all = mtLoad(); all.push({ participant: P.pid, session: P.session, block, n: done.length, n_unsure: nUnsure, pse: +fit.pse.toFixed(4), beta: +fit.beta.toFixed(3), pse_excl_unsure: fitEx ? +fitEx.pse.toFixed(4) : '', utc: log.meta.endUtc }); mtSave(all); }
  logEvent('mae_test_end', state.aborted ? 'aborted' : 'completed');
  state.aborted = false; setPhase('mt_end');
  const pseTxt = fit ? `PSE = ${(fit.pse * 100).toFixed(1)}%` : 'PSE: –';
  if (state.desktop || renderer.xr.isPresenting) await waitConfirm(['后效测试结束，谢谢！', 'MAE test finished, thank you!', pseTxt + '（正值 = 需要更多“靠近”一致性才能抵消）', pseTxt + ' (positive = more toward coherence needed to null)']);
  finishMae();
}

function mtSummaryText() {
  const rows = mtLoad().filter(r => r.participant === P.pid);
  if (!rows.length) return '';
  const last = {}; for (const r of rows) last[r.block] = r;
  let s = '\n本被试已完成的后效测试（每种取最近一次） Completed MAE blocks for this participant (latest of each):';
  for (const [b, r] of Object.entries(last)) s += `\n  ${MT_BLOCK[b][0]} ${MT_BLOCK[b][1]}: PSE = ${(r.pse * 100).toFixed(1)}%, slope β = ${r.beta}, n = ${r.n}`;
  if (last.baseline) for (const b of ['Approaching', 'Receding']) if (last[b])
    s += `\n  后效大小 MAE size（${MT_BLOCK[b][0]} − 基线 baseline）: ${((last[b].pse - last.baseline.pse) * 100).toFixed(1)}%`;
  return s;
}

// ------------------------------------------------------------------ 实验流程
function showScene(on) { world.visible = on; }

async function runAdapter(cond) {
  if (P.adapter === 'czuba') {
    if (cond === 'NoAdapt') czStart('fix');
    else czStart('adapt', { dir: cond === 'Approaching' ? 1 : cond === 'Receding' ? -1 : 0 });
    await waitSec(P.adaptDur); czStop(); return;
  }
  if (cond === 'NoAdapt') { showFixation(true); await waitSec(P.adaptDur); showFixation(false); return; }
  startDots(cond === 'Approaching' ? 'Approaching' : cond === 'Receding' ? 'Receding' : 'Static');
  if (P.fixAll) showFixation(true);
  await waitSec(P.adaptDur);
  stopDots(); showFixation(false);
}

async function runFlight(seg) {
  placeRigAtSegment(seg);
  showScene(true);
  flight.active = true;
  await waitUntil(() => flight.t >= P.flightDur || state.aborted);
  flight.active = false;
  showScene(false);
}

async function askFms(start) {
  let v = Math.max(0, Math.min(20, start));
  panel.place(); panel.fms(v);
  consumeConfirm(); consumeStep();
  const t0 = state.now;
  let res = null;
  await waitUntil(() => {
    if (state.aborted) { res = { value: null, rt: '', timedOut: false }; return true; }
    const s = consumeStep();
    if (s) { v = Math.max(0, Math.min(20, v + s)); panel.fms(v); }
    if (consumeConfirm() && state.now - t0 > 300) { res = { value: v, rt: ((state.now - t0) / 1000).toFixed(3), timedOut: false }; return true; }
    if (P.ratingTimeout > 0 && state.now - t0 > P.ratingTimeout * 1000) { res = { value: null, rt: '', timedOut: true }; return true; }
    return false;
  });
  panel.hide();
  return res;
}

async function askChoice(q, opts) {
  let sel = 1; panel.place(); panel.choice(q, opts, sel); consumeConfirm(); consumeStep();
  const t0 = state.now; let res = null;
  await waitUntil(() => {
    if (state.aborted) { res = { value: '', rt: '' }; return true; }
    const s = consumeStep(); if (s) { sel = Math.max(0, Math.min(opts.length - 1, sel + s)); panel.choice(q, opts, sel); }
    if (consumeConfirm() && state.now - t0 > 300) { res = { value: opts[sel], rt: ((state.now - t0) / 1000).toFixed(3) }; return true; }
    return false;
  });
  panel.hide(); return res;
}

async function waitConfirm(lines) {
  panel.place(); panel.message(lines); consumeConfirm();
  await waitUntil(() => consumeConfirm() || state.aborted);
  panel.hide();
}

async function runPreview() {
  state.running = true; state.previewOnly = true; state.aborted = false;
  placeRigAtSegment(0);
  await waitConfirm(['飞行预览', 'Flight preview', '扣扳机 / 按 Enter 播放 5 s 飞行', 'Trigger / Enter: play the 5-s flight']);
  while (!state.aborted) {
    await runFlight(0);
    await waitConfirm(['预览结束', 'Preview finished', '扣扳机再播放一次；B 键 / Esc 退出', 'Trigger: play again; B / Esc: exit']);
  }
  finish(false);
}

async function runDotsPreview() {
  state.running = true; state.previewOnly = true; state.aborted = false;
  const cond = P.cond === 'NoAdapt' ? 'Approaching' : P.cond;
  placeRigAtSegment(0);
  await waitConfirm(['Dots 预览：' + COND_SHORT[cond][0], 'Dots preview: ' + COND_SHORT[cond][1], '扣扳机 / 按 Enter 播放 ' + P.adaptDur + ' s（条件取“实验条件”的选择）', 'Trigger / Enter: play ' + P.adaptDur + ' s (uses the selected condition)']);
  while (!state.aborted) {
    await runAdapter(cond);
    await waitConfirm(['预览结束', 'Preview finished', '扣扳机再播放一次；B 键 / Esc 退出', 'Trigger: play again; B / Esc: exit']);
  }
  finish(false);
}

async function runSession() {
  const cond = activeCondition();
  Object.assign(log, { trials: [], frames: [], events: [], mae: [] });
  state.running = true; state.aborted = false; state.trial = 0;
  log.meta = {
    version: VERSION, startUtc: new Date().toISOString(), condition: cond, adapter: P.adapter, participant: P.pid,     session: P.session, params: { ...P }, ssqPre: readSSQ('ssqPre'), userAgent: navigator.userAgent,
    xr: renderer.xr.isPresenting, frameRate: renderer.xr.getSession()?.frameRate ?? null, segmentStarts_m: segStarts,
  };
  placeRigAtSegment(0);
  showScene(false);
  logEvent('session_ready', cond);
  await waitConfirm(['准备好后扣扳机开始', 'Pull the trigger when ready', '每次：先看点 → 再看一段飞行 → 给恶心程度打分', 'Each trial: dots → a short flight → rate your sickness', '任何时候想停止，请按 B/Y 键或摘下头显', 'To stop at any time, press B/Y or remove the headset']);
  logEvent('session_start', cond);

  let lastFms = 0, stopped = false;
  for (let trial = 1; trial <= P.nTrials && !state.aborted; trial++) {
    state.trial = trial;
    const rec = { participant: P.pid, session: P.session, condition: cond, adapter: P.adapter, trial, utc_start: new Date().toISOString() };
    setPhase('blank'); rec.t_blank = nowS().toFixed(4);
    showScene(false); await waitSec(P.preBlank); if (state.aborted) break;

    const seg = (trial - 1) % segStarts.length;
    placeRigAtSegment(seg); // 让适应刺激的方向 = 接下来的飞行方向
    setPhase('adapt'); rec.t_adapt = nowS().toFixed(4);
    await runAdapter(cond); rec.t_adapt_end = nowS().toFixed(4); if (state.aborted) break;

    setPhase('flight'); rec.t_flight = nowS().toFixed(4); rec.segment = seg;
    await runFlight(seg); rec.t_flight_end = nowS().toFixed(4); rec.flight_dist_m = flight.s.toFixed(2);
    if (state.aborted) break;
    setPhase('post_blank'); await waitSec(P.postBlank);

    setPhase('rating'); rec.fms_start = P.fmsStartPrev ? lastFms : 0; rec.t_rating = nowS().toFixed(4);
    const r = await askFms(rec.fms_start);
    rec.t_response = nowS().toFixed(4); rec.fms = r.value ?? ''; rec.rt = r.rt; rec.timed_out = r.timedOut ? 1 : 0;
    if (r.value !== null) lastFms = r.value;
    log.trials.push(rec); backupTrials();
    if (r.value !== null && r.value >= P.stopFms) { stopped = true; logEvent('stop_rule', 'FMS=' + r.value); break; }
    setPhase('iti'); await waitSec(P.iti);
  }

  if (!stopped && !state.aborted && P.maeProbes > 0 && cond !== 'NoAdapt') {
    await waitConfirm(['接下来：判断点的运动方向', 'Next: judge the motion of the dots', '先看一段运动的点，再看静止的点，请回答静止的点“看起来”在怎么动', 'Moving dots, then static dots: how do the static dots appear to move?']);
    for (let i = 1; i <= P.maeProbes && !state.aborted; i++) {
      state.trial = 1000 + i;
      setPhase('mae_blank'); placeRigAtSegment(0); await waitSec(P.preBlank);
      setPhase('mae_adapt'); const tA = nowS(); await runAdapter(cond);
      setPhase('mae_test'); const tT = nowS(); startDots('Static'); if (P.fixAll) showFixation(true); await waitSec(P.maeTestDur); stopDots(); showFixation(false);
      setPhase('mae_response');
      const c = await askChoice('静止的点看起来在…\nThe static dots appear to be…', ['靠近\nApproaching', '不动\nNot moving', '远离\nReceding']);
      log.mae.push({ participant: P.pid, session: P.session, condition: cond, probe: i, t_adapt: tA.toFixed(4), t_test: tT.toFixed(4), response: (c.value || '').split('\n')[1] || c.value, rt: c.rt });
      setPhase('iti'); await waitSec(P.iti);
    }
  }
  log.meta.endUtc = new Date().toISOString();
  log.meta.trialsCompleted = log.trials.length;
  log.meta.stoppedByRule = stopped;
  log.meta.aborted = state.aborted; log.meta.abortReason = state.abortReason;
  log.meta.lastFms = lastFms;
  logEvent('session_end', state.aborted ? 'aborted' : stopped ? 'stop_rule' : 'completed');
  state.aborted = false;
  if (state.desktop || renderer.xr.isPresenting) await waitConfirm(['实验结束，谢谢！', 'Session finished, thank you!', '请摘下头显（扣扳机 / Enter 返回）', 'Please remove the headset (trigger / Enter to return)']);
  finish(true);
}

async function finishMae() {
  state.running = false; czStop(); panel.hide(); showScene(false);
  const s = renderer.xr.getSession(); if (s) { try { await s.end(); } catch {} }
  document.body.classList.remove('running');
  const box = document.getElementById('resultBox'); box.style.display = 'block';
  const f = log.meta.fit, b = log.meta.block;
  document.getElementById('resultText').textContent =
    `后效测试 MAE test：${MT_BLOCK[b][0]}  ${MT_BLOCK[b][1]}\n完成 trial  Trials completed：${log.meta.trialsCompleted}${log.meta.aborted ? '（中止 aborted：' + log.meta.abortReason + '）' : ''}` +
    (f ? `\nPSE = ${(f.pse * 100).toFixed(1)}%  (shift α = ${(f.alpha * 100).toFixed(1)}%, slope β = ${f.beta.toFixed(3)})；“无法确定”记 0.5  unsure scored 0.5` : '\n数据不足，无法拟合 Not enough data to fit') +
    `\n无法确定 Unsure：${log.meta.nUnsure ?? 0} 次` + (log.meta.fitExcludingUnsure ? `；剔除后 excluding unsure：PSE = ${(log.meta.fitExcludingUnsure.pse * 100).toFixed(1)}%` : '') +
    (f && (Math.abs(f.pse) > 0.95 || f.beta < 0.5) ? '\n注意：拟合不可靠（PSE 超出测试范围或斜率过平），可能是作答随机或 trial 太少。 Warning: unreliable fit (PSE outside tested range or flat slope).' : '') +
    mtSummaryText();
  const n = await uploadAll();
  document.getElementById('resultText').textContent += n ? `\n已自动保存 ${n} 个文件到电脑的 data/ 目录。 ${n} files saved automatically to data/ on the computer.` : '\n（未连接 server.py，请点下面按钮下载数据）(server.py not connected: use the buttons below to download the data)';
  window.scrollTo(0, 0);
}

async function finish(hasData) {
  state.running = false; state.previewOnly = false;
  flight.active = false; stopDots(); czStop(); showFixation(false); panel.hide(); showScene(false);
  const s = renderer.xr.getSession(); if (s) { try { await s.end(); } catch {} }
  document.body.classList.remove('running');
  if (!hasData) return;
  const box = document.getElementById('resultBox'); box.style.display = 'block';
  const fmsList = log.trials.map(t => t.fms === '' ? '–' : t.fms).join(', ');
  document.getElementById('resultText').textContent =
    `条件 Condition：${COND_CN[log.meta.condition]}\n完成 trial  Trials completed：${log.meta.trialsCompleted}/${P.nTrials}` +
    `${log.meta.stoppedByRule ? '（达到停止阈值 stop threshold reached）' : ''}${log.meta.aborted ? '（中止 aborted：' + log.meta.abortReason + '）' : ''}\nFMS：${fmsList}\n帧记录 Frame rows：${log.frames.length}`;
  const n = await uploadAll();
  document.getElementById('resultText').textContent += n ? `\n已自动保存 ${n} 个文件到电脑的 data/ 目录。 ${n} files saved automatically to data/ on the computer.` : '\n（未连接 server.py，请点下面按钮下载数据）(server.py not connected: use the buttons below to download the data)';
  window.scrollTo(0, 0);
}

// 结果下载（后测 SSQ 填完后再下载 session.json 即可包含后测）
document.getElementById('dlTrials').onclick = () => download(fileBase() + '_trials.csv', toCSV(log.trials));
document.getElementById('dlFrames').onclick = () => download(fileBase() + '_frames.csv', FRAME_HEADER + '\n' + log.frames.join('\n') + '\n');
document.getElementById('dlEvents').onclick = () => download(fileBase() + '_events.csv', toCSV(log.events) + (log.mae.length ? '\n' + toCSV(log.mae) : ''));
function stampBase() { return log.meta.startUtc ? fileBase() : `${P.pid}_S${P.session}_${P.cond}_${new Date().toISOString().replace(/[:.]/g, '-')}`; }
document.getElementById('dlMaeTest').onclick = () => download(stampBase() + '_mae_test.csv', toCSV(log.maeTest || []));
document.getElementById('dlMaeSummary').onclick = () => download(`${P.pid}_mae_summary.csv`, toCSV(mtLoad().filter(r => r.participant === P.pid)));
document.getElementById('dlSSQ').onclick = () => download(stampBase() + '_ssq.csv', '\ufeff' + toCSV(ssqRows()));
document.getElementById('dlParams').onclick = () => download(stampBase() + '_params.csv', '\ufeff' + toCSV(paramRows()));
document.getElementById('dlParamsJson').onclick = () => download(stampBase() + '_params.json', JSON.stringify({ version: VERSION, savedUtc: new Date().toISOString(), params: P }, null, 2), 'application/json');
document.getElementById('dlAll').onclick = () => {
  log.meta.ssqPost = readSSQ('ssqPost');
  download(stampBase() + '_all.json', JSON.stringify({ version: VERSION, exportedUtc: new Date().toISOString(), participant: P.pid, session: P.session, condition: log.meta.condition || P.cond,
    params: P, ssq: { pre: readSSQ('ssqPre'), post: readSSQ('ssqPost') }, session_meta: log.meta, trials: log.trials, events: log.events, mae: log.mae }, null, 2), 'application/json');
};
document.getElementById('dlMeta').onclick = async () => {
  log.meta.ssqPost = readSSQ('ssqPost');
  download(fileBase() + '_session.json', JSON.stringify(log.meta, null, 2), 'application/json');
  try { await fetch('save?name=' + encodeURIComponent(fileBase() + '_session.json'), { method: 'POST', body: JSON.stringify(log.meta, null, 2) }); } catch {}
};

// ------------------------------------------------------------------ 启动
const statusEl = document.getElementById('status');
let xrSupported = false;
function updateStatus() {
  const c = activeCondition();
  statusEl.textContent = (xrSupported ? '✓ 支持 WebXR，可以进入 VR。 WebXR supported: ready to enter VR.' :
      '✗ 当前浏览器不支持 immersive-vr（在 Quest 浏览器中通过 https 或 localhost 打开），可以先用桌面测试。\n✗ This browser does not support immersive-vr (open it in the Quest browser over https or localhost). Desktop test is available.') +
    `\n适应刺激 Adapter：${P.adapter === 'czuba' ? 'Czuba 2011 复刻  Czuba 2011 replication' : '原论文 dots  Paper dots'}` +
    `\n本次 session 条件：${COND_SHORT[c][0]}（被试 ${P.pid}，第 ${P.session} 次）\nThis session: ${COND_SHORT[c][1]} (participant ${P.pid}, session ${P.session})` +
    (c === 'NoAdapt' ? '\n注意：这个条件没有 dots，适应阶段只显示注视十字。想看 dots 请用「预览 dots」。\nNote: this condition has no dots, only the fixation cross. Use "Preview dots" to see the dots.' : '');
}
async function prepare() { saveParams(); buildWorld(); buildDots(); czBuild(); }

async function enterVR(fn) {
  await prepare();
  const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
  await renderer.xr.setSession(session);
  try { if (session.supportedFrameRates?.includes(P.fps)) await session.updateTargetFrameRate(P.fps); } catch {}
  session.addEventListener('end', () => { if (state.running) requestAbort('xr_session_ended'); });
  document.body.classList.add('running');
  state.desktop = false; lastT = null; camera.layers.disable(1);
  fn();
}
async function enterDesktop(fn) {
  await prepare();
  document.body.classList.add('running'); onResize();
  state.desktop = true; mouse.yaw = 0; mouse.pitch = 0; camera.position.set(0, 0, 0); lastT = null; camera.layers.enable(1); // 桌面只显示左眼图像
  fn();
}

document.getElementById('btnVR').onclick = () => enterVR(runSession).catch(e => { statusEl.textContent = '进入 VR 失败 Failed to enter VR：' + e.message; });
document.getElementById('btnDesk').onclick = () => enterDesktop(runSession);
document.getElementById('btnPreview').onclick = () => (xrSupported ? enterVR(runPreview) : enterDesktop(runPreview)).catch(e => { statusEl.textContent = '失败 Failed：' + e.message; });
document.getElementById('btnDots').onclick = () => (xrSupported ? enterVR(runDotsPreview) : enterDesktop(runDotsPreview)).catch(e => { statusEl.textContent = '失败 Failed：' + e.message; });
document.getElementById('btnMae').onclick = () => (initAudio(), 0) || (xrSupported ? enterVR(runMaeTest) : enterDesktop(runMaeTest)).catch(e => { statusEl.textContent = '失败 Failed：' + e.message; });
document.getElementById('btnReset').onclick = () => { P = { ...DEFAULTS }; saveParams(); buildForm(); updateStatus(); };

buildForm(); buildSSQ('ssqPre'); buildSSQ('ssqPost'); setSSQLang(ssqLang);
document.querySelectorAll('#ssqLang button').forEach(b => b.onclick = () => setSSQLang(b.dataset.lang));
document.getElementById('ver').textContent = '版本 Version v' + VERSION;
(async () => {
  try { xrSupported = !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-vr')); } catch { xrSupported = false; }
  document.getElementById('btnVR').disabled = !xrSupported;
  updateStatus();
})();
// 离线缓存：https 或 localhost 下注册 service worker，第一次联网打开后即可离线使用
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('./sw.js').then(() => {
    const el = document.getElementById('ver'); if (el) el.textContent += ' · 已缓存，可离线 Offline ready';
  }).catch(() => {});
}
window.__preadapt = { P, log, state, flight, dots, input, cz, logisticFit }; // 调试用
