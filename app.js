// 短时 Pre-adaptation 晕动实验 (WebXR, three.js r160)
// Trial: blank -> adapt (dots / fixation) -> nauseogenic flight -> FMS rating -> ITI
import * as THREE from 'three';

const VERSION = '2.16.3';

// ------------------------------------------------------------------ 参数
// [key, label, default, type, help, group]；文字为 [中文, English, Français]，选项为 'value:中文|English|Français'
const LANGS = ['zh', 'en', 'fr'];
let lang = (() => { try { return localStorage.getItem('preadapt_lang') || localStorage.getItem('preadapt_ssq_lang') || 'en'; } catch { return 'en'; } })();
if (!LANGS.includes(lang)) lang = 'en';
const tr = x => Array.isArray(x) ? (x[LANGS.indexOf(lang)] ?? x[1]) : (x ?? '');
const L3 = (zh, en, fr) => tr([zh, en, fr]);
const G1 = ['被试 / Session', 'Participant / Session', 'Participant / Session'];
const G2 = ['时间', 'Timing', 'Durées'];
const G3 = ['Dots（论文参数）', 'Dots (paper parameters)', 'Points (paramètres de l’article)'];
const G4 = ['致晕飞行', 'Nauseogenic flight', 'Vol nauséogène'];
const G5 = ['场景', 'Scene', 'Scène'];
const G6 = ['Czuba 模式（Czuba et al., 2011）', 'Czuba mode (Czuba et al., 2011)', 'Mode Czuba (Czuba et al., 2011)'];
const G7 = ['后效测试（MAE）', 'MAE test', 'Test de l’effet consécutif'];
const G8 = ['全视野光流 dots（v2.15，与飞行匹配）', 'Full-field flow dots (v2.15, matched to the flight)', 'Points de flux plein champ (v2.15, assortis au vol)'];
const SCHEMA = [
  ['pid', ['被试 ID', 'Participant ID', 'ID du participant'], 'P01', 'text', '', G1],
  ['session', ['第几次 session', 'Session no.', 'N° de session'], 1, 'int', ['从 1 开始', 'Starts at 1', 'Commence à 1'], G1],
  ['cond', ['实验条件', 'Condition', 'Condition'], 'NoAdapt',
    ['NoAdapt:无适应（注视点）|No adaptation (fixation)|Sans adaptation (point de fixation)', 'StaticDots:静止 dots|Static dots|Points statiques',
     'Approaching:靠近 dots|Approaching dots|Points qui s’approchent', 'Receding:远离 dots|Receding dots|Points qui s’éloignent'],
    ['每次 session 手动选择', 'Chosen manually for each session', 'Choisie manuellement à chaque session'], G1],
  ['adapter', ['适应刺激类型', 'Adapter type', 'Type de stimulus d’adaptation'], 'paper',
    ['paper:原论文 dots|Paper dots|Points de l’article', 'czuba:Czuba 2011 复刻|Czuba 2011 replication|Réplication de Czuba 2011', 'flow:全视野光流 dots（与飞行匹配）|Full-field flow dots (matched to flight)|Points de flux plein champ (assortis au vol)'],
    ['Czuba：双眼分视立体镜，只有视差变化。光流 dots：密集 3D 点云，速度 = 飞行速度，全部深度线索，覆盖周边视野', 'Czuba: dichoptic stereogram, disparity change only. Flow dots: dense 3D cloud at flight speed, all depth cues, covers the periphery', 'Czuba : stéréogramme dichoptique, disparité seule. Flux : nuage 3D dense à la vitesse du vol, tous les indices, périphérie couverte'], G1],
  ['initAdapt', ['初始长适应 (s)', 'Initial long adaptation (s)', 'Adaptation initiale longue (s)'], 0, 'num', ['只加在第 1 个 trial 的适应前（之后每个 trial 是 top-up）；0 = 不加', 'Added before the first trial’s adaptation only (later trials are top-ups); 0 = none', 'Ajoutée seulement avant le 1er essai (les suivants sont des rappels) ; 0 = aucune'], G1],
  ['nTrials', ['Trial 数', 'Number of trials', 'Nombre d’essais'], 5, 'int', ['5 × 5 s = 25 s 飞行（论文为 60 s，即 12 个）', '5 × 5 s = 25 s of flight (the paper used 60 s, i.e. 12)', '5 × 5 s = 25 s de vol (l’article : 60 s, soit 12)'], G1],
  ['stopFms', ['停止阈值 FMS ≥', 'Stop threshold FMS ≥', 'Seuil d’arrêt FMS ≥'], 15, 'int', ['达到即结束 session', 'Session ends when reached', 'La session s’arrête une fois atteint'], G1],
  ['maeProbes', ['MAE 检验 trial 数', 'MAE probe trials', 'Essais de sondage de l’effet consécutif'], 0, 'int', ['主 trial 后；0 = 不做', 'After the main trials; 0 = none', 'Après les essais principaux ; 0 = aucun'], G1],

  ['preBlank', ['适应前黑屏 (s)', 'Blank before adaptation (s)', 'Écran noir avant l’adaptation (s)'], 0.5, 'num', '', G2],
  ['adaptDur', ['适应刺激时长 (s)', 'Adaptation duration (s)', 'Durée de l’adaptation (s)'], 5, 'num', '', G2],
  ['flightDur', ['飞行时长 (s)', 'Flight duration (s)', 'Durée du vol (s)'], 5, 'num', '', G2],
  ['postBlank', ['飞行后黑屏 (s)', 'Blank after flight (s)', 'Écran noir après le vol (s)'], 0.2, 'num', '', G2],
  ['iti', ['ITI (s)', 'Inter-trial interval (s)', 'Intervalle entre essais (s)'], 1.0, 'num', '', G2],
  ['ratingTimeout', ['打分超时 (s)', 'Rating timeout (s)', 'Délai de réponse (s)'], 15, 'num', ['0 = 不超时', '0 = no timeout', '0 = pas de délai'], G2],
  ['fmsStartPrev', ['FMS 起始值 = 上次评分', 'FMS starts at previous rating', 'L’échelle FMS part de la note précédente'], true, 'bool', ['不勾选则每次从 0', 'Unchecked: starts at 0', 'Décoché : part de 0'], G2],
  ['maeTestDur', ['MAE 检验静止点时长 (s)', 'MAE probe: static dots duration (s)', 'Sondage : durée des points statiques (s)'], 1, 'num', '', G2],

  ['nDots', ['点数', 'Number of dots', 'Nombre de points'], 100, 'int', '', G3],
  ['rMin', ['最近距离 rMin (m)', 'Nearest distance rMin (m)', 'Distance minimale rMin (m)'], 3, 'num', '', G3],
  ['rMax', ['最远距离 rMax (m)', 'Farthest distance rMax (m)', 'Distance maximale rMax (m)'], 8, 'num', '', G3],
  ['cone', ['圆锥半角 (°)', 'Cone half-angle (°)', 'Demi-angle du cône (°)'], 40, 'num', '', G3],
  ['exclusion', ['中央排除半角 (°)', 'Central exclusion half-angle (°)', 'Demi-angle d’exclusion centrale (°)'], 0, 'num', ['0 = 全视野；>0 = 外周', '0 = full field; >0 = peripheral', '0 = champ complet ; >0 = périphérique'], G3],
  ['sizeMin', ['最小视角 (°)', 'Min. angular size (°)', 'Taille angulaire min. (°)'], 0.10, 'num', ['生成时', 'At generation', 'À l’apparition'], G3],
  ['sizeMax', ['最大视角 (°)', 'Max. angular size (°)', 'Taille angulaire max. (°)'], 0.20, 'num', ['生成时', 'At generation', 'À l’apparition'], G3],
  ['sizeJit', ['大小随机 ±', 'Size jitter ±', 'Variation de taille ±'], 0.20, 'num', ['0.2 = ±20%', '0.2 = ±20%', '0,2 = ±20 %'], G3],
  ['dotSpeed', ['点径向速度 (m/s)', 'Radial dot speed (m/s)', 'Vitesse radiale des points (m/s)'], 6, 'num', ['论文中 = V0', '= V0 in the paper', '= V0 dans l’article'], G3],
  ['envT', ['透明度包络周期 T (s)', 'Opacity envelope period T (s)', 'Période de l’enveloppe d’opacité T (s)'], 3, 'num', ['sin² 包络', 'sin² envelope', 'Enveloppe en sin²'], G3],
  ['gateN', ['每 N 帧显示 1 帧', 'Show 1 of every N frames', 'Afficher 1 image sur N'], 3, 'int', ['论文 = 3；1 = 连续', 'Paper = 3; 1 = continuous', 'Article = 3 ; 1 = continu'], G3],
  ['deskDotScale', ['桌面模式点放大倍数', 'Desktop dot scale', 'Agrandissement des points (bureau)'], 15, 'num', ['仅桌面测试；VR 中始终用论文大小', 'Desktop only; VR always uses the paper size', 'Bureau uniquement ; en RV, toujours la taille de l’article'], G3],
  ['fixSize', ['注视十字大小 (°)', 'Fixation cross size (°)', 'Taille de la croix de fixation (°)'], 3, 'num', ['视角，不随距离变', 'Visual angle, independent of distance', 'Angle visuel, indépendant de la distance'], G3],
  ['fixDist', ['注视十字距离 (m)', 'Fixation cross distance (m)', 'Distance de la croix de fixation (m)'], 5.5, 'num', ['默认 = (rMin + rMax) / 2', 'Default = (rMin + rMax) / 2', 'Par défaut = (rMin + rMax) / 2'], G3],
  ['fixAll', ['dots 条件也显示注视十字', 'Show fixation in dot conditions', 'Croix de fixation aussi avec les points'], true, 'bool', ['不勾选则只有无适应条件显示十字', 'Unchecked: only in No adaptation', 'Décoché : seulement sans adaptation'], G3],

  ['speed', ['基础前进速度 (m/s)', 'Base forward speed (m/s)', 'Vitesse d’avance de base (m/s)'], 12, 'num', ['越快光流越强', 'Faster = stronger optic flow', 'Plus rapide = flux optique plus fort'], G4],
  ['speedOscA', ['速度波动幅度（比例）', 'Speed oscillation (fraction)', 'Oscillation de vitesse (fraction)'], 0.35, 'num', ['0.35 = ±35%', '0.35 = ±35%', '0,35 = ±35 %'], G4],
  ['speedOscF', ['速度波动频率 (Hz)', 'Speed oscillation frequency (Hz)', 'Fréquence d’oscillation de vitesse (Hz)'], 0.5, 'num', '', G4],
  ['pulseDv', ['加速脉冲 Δv (m/s)', 'Acceleration pulse Δv (m/s)', 'Impulsion d’accélération Δv (m/s)'], 8, 'num', ['0 = 无', '0 = none', '0 = aucune'], G4],
  ['pulseTimes', ['脉冲时刻 (s)', 'Pulse times (s)', 'Instants des impulsions (s)'], '1.5,3.5', 'text', ['逗号分隔', 'Comma-separated', 'Séparés par des virgules'], G4],
  ['pulseW', ['脉冲宽度 (s)', 'Pulse width (s)', 'Durée d’une impulsion (s)'], 0.35, 'num', '', G4],
  ['rollA', ['Roll 幅度 (°)', 'Roll amplitude (°)', 'Amplitude du roulis (°)'], 15, 'num', '', G4],
  ['rollF', ['Roll 频率 (Hz)', 'Roll frequency (Hz)', 'Fréquence du roulis (Hz)'], 0.2, 'num', ['0.1–0.3 Hz 最致晕', '0.1–0.3 Hz is most nauseogenic', '0,1–0,3 Hz : le plus nauséogène'], G4],
  ['yawA', ['Yaw 幅度 (°)', 'Yaw amplitude (°)', 'Amplitude du lacet (°)'], 10, 'num', '', G4],
  ['yawF', ['Yaw 频率 (Hz)', 'Yaw frequency (Hz)', 'Fréquence du lacet (Hz)'], 0.2, 'num', '', G4],
  ['pitchA', ['Pitch 幅度 (°)', 'Pitch amplitude (°)', 'Amplitude du tangage (°)'], 5, 'num', '', G4],
  ['pitchF', ['Pitch 频率 (Hz)', 'Pitch frequency (Hz)', 'Fréquence du tangage (Hz)'], 0.25, 'num', '', G4],
  ['bobA', ['上下颠簸 (m)', 'Vertical bob (m)', 'Balancement vertical (m)'], 0.06, 'num', '', G4],
  ['bobF', ['颠簸频率 (Hz)', 'Bob frequency (Hz)', 'Fréquence du balancement vertical (Hz)'], 1.6, 'num', ['1–2 Hz', '1–2 Hz', '1–2 Hz'], G4],
  ['swayA', ['左右摆动 (m)', 'Lateral sway (m)', 'Balancement latéral (m)'], 0.25, 'num', '', G4],
  ['swayF', ['摆动频率 (Hz)', 'Sway frequency (Hz)', 'Fréquence du balancement latéral (Hz)'], 0.3, 'num', '', G4],
  ['jitPos', ['镜头抖动位置 (m)', 'Camera jitter, position (m)', 'Tremblement de caméra, position (m)'], 0.02, 'num', '', G4],
  ['jitRot', ['镜头抖动角度 (°)', 'Camera jitter, rotation (°)', 'Tremblement de caméra, rotation (°)'], 0.8, 'num', '', G4],
  ['jitF', ['抖动基频 (Hz)', 'Jitter base frequency (Hz)', 'Fréquence de base du tremblement (Hz)'], 6, 'num', '', G4],
  ['flightFix', ['飞行时显示中央注视点', 'Central fixation during the flight', 'Point de fixation central pendant le vol'], false, 'bool', ['头部锁定，和 Czuba 适应的注视点在同一位置，让隧道落在被适应的那片环形视野上', 'Head-locked, same place as the Czuba fixation, so the tunnel falls on the adapted annulus', 'Fixé à la tête, comme la fixation Czuba'], G4],
  ['rampIn', ['振荡淡入 (s)', 'Oscillation ramp-in (s)', 'Montée progressive des oscillations (s)'], 0.2, 'num', ['0 = 突然开始', '0 = abrupt onset', '0 = début brusque'], G4],

  ['tunnelR', ['隧道半径 (m)', 'Tunnel radius (m)', 'Rayon du tunnel (m)'], 3, 'num', ['越窄光流越强', 'Narrower = stronger optic flow', 'Plus étroit = flux optique plus fort'], G5],
  ['bend', ['路径弯曲 (m / 20 m)', 'Path curvature (m per 20 m)', 'Courbure du trajet (m par 20 m)'], 6, 'num', ['0 = 直线', '0 = straight', '0 = droit'], G5],
  ['nSegments', ['不同路段数', 'Number of path segments', 'Nombre de segments du trajet'], 6, 'int', ['每个 trial 按顺序轮换', 'Rotated across trials', 'Alternés d’un essai à l’autre'], G5],
  ['seed', ['随机种子', 'Random seed', 'Graine aléatoire'], 1, 'int', ['所有条件相同', 'Same for all conditions', 'Identique pour toutes les conditions'], G5],
  ['ringEvery', ['光环间距 (m)', 'Ring spacing (m)', 'Espacement des anneaux (m)'], 6, 'num', '', G5],
  ['fogFar', ['雾远端 (m)', 'Fog far distance (m)', 'Distance du brouillard (m)'], 90, 'num', '', G5],
  ['fps', ['目标帧率 (Hz)', 'Target frame rate (Hz)', 'Fréquence d’images visée (Hz)'], 90, 'int', 'Quest 3: 72/90/120', G5],

  ['czN', ['点数', 'Number of dots', 'Nombre de points'], 80, 'int', ['仅在不保持密度时使用', 'Used only when density is not kept', 'Utilisé seulement si la densité n’est pas conservée'], G6],
  ['czKeepDensity', ['保持 Czuba 的点密度', 'Keep Czuba’s dot density', 'Conserver la densité de points de Czuba'], true, 'bool', ['点数按环形面积自动计算（80 点 / 2.5–8°）', 'N scaled by annulus area (80 dots / 2.5–8°)', 'N ajusté à l’aire de l’anneau (80 points / 2,5–8°)'], G6],
  ['czSize', ['点大小 (°)', 'Dot size (°)', 'Taille des points (°)'], 0.15, 'num', '9 arcmin', G6],
  ['czEccMin', ['环形内径 (°)', 'Annulus inner eccentricity (°)', 'Excentricité interne de l’anneau (°)'], 2.5, 'num', '', G6],
  ['czEccMax', ['环形外径 (°)', 'Annulus outer eccentricity (°)', 'Excentricité externe de l’anneau (°)'], 30, 'num', ['Czuba 原文 8°（显示器只有 22°）', 'Paper: 8° (22° display)', 'Article : 8° (écran de 22°)'], G6],
  ['czDisp', ['视差范围 ± (arcmin)', 'Disparity range ± (arcmin)', 'Plage de disparité ± (arcmin)'], 72, 'num', '', G6],
  ['czSpeed', ['单眼速度 (°/s)', 'Monocular speed (°/s)', 'Vitesse monoculaire (°/s)'], 3, 'num', ['两眼相反方向。Czuba = 0.6；v2.13 默认 3。主实验的 Czuba 适应、后效测试（适应、练习、测试）全部用这一个值', 'Opposite directions in the two eyes. Czuba = 0.6; default 3 since v2.13. Used by every Czuba mode (main-experiment adaptation, MAE adaptation / practice / test)', 'Sens opposés dans les deux yeux. Czuba = 0,6 ; 3 par défaut depuis v2.13. Utilisé par tous les modes Czuba'], G6],
  ['czPlane', ['注视平面距离 (m)', 'Fixation plane distance (m)', 'Distance du plan de fixation (m)'], 1.5, 'num', ['±72 arcmin 需 ≤ 3 m', '±72 arcmin needs ≤ 3 m', '±72 arcmin exige ≤ 3 m'], G6],
  ['czGray', ['中灰背景', 'Mid-gray background', 'Fond gris moyen'], true, 'bool', ['不勾选则黑色', 'Unchecked: black', 'Décoché : noir'], G6],
  ['czNoise', ['1/f 噪声纹理', '1/f noise texture', 'Texture de bruit 1/f'], true, 'bool', ['注视点周围和环外，零视差', 'Around fixation and outside the annulus, zero disparity', 'Autour de la fixation et hors de l’anneau, disparité nulle'], G6],
  ['czCenter', ['中央噪声半径 (°)', 'Central noise radius (°)', 'Rayon du bruit central (°)'], 0.75, 'num', '', G6],
  ['czSurround', ['外围噪声起点 (°)', 'Surround noise starts at (°)', 'Début du bruit périphérique (°)'], 31.8, 'num', ['Czuba 原文 9.8°', 'Paper: 9.8°', 'Article : 9,8°'], G6],
  ['czBox', ['注视方框边长 (°)', 'Fixation square size (°)', 'Côté du carré de fixation (°)'], 0.5, 'num', ['含 nonius 线', 'With nonius lines', 'Avec lignes de nonius'], G6],

  ['flowN', ['点数', 'Number of dots', 'Nombre de points'], 1500, 'int', '', G8],
  ['flowRIn', ['离视线最近 (m)', 'Min. distance from line of sight (m)', 'Distance min. à l’axe du regard (m)'], 0.7, 'num', ['圆柱内径，留出注视十字', 'Inner radius of the cylinder, keeps the fixation clear', 'Rayon interne du cylindre'], G8],
  ['flowROut', ['离视线最远 (m)', 'Max. distance from line of sight (m)', 'Distance max. à l’axe du regard (m)'], 4, 'num', ['圆柱外径（隧道半径附近）', 'Outer radius (about the tunnel radius)', 'Rayon externe (≈ rayon du tunnel)'], G8],
  ['flowLen', ['前方深度 (m)', 'Depth ahead (m)', 'Profondeur devant (m)'], 40, 'num', ['点从 -深度 到身后 2 m', 'Dots span from −depth to 2 m behind', 'De −profondeur à 2 m derrière'], G8],
  ['flowSize', ['点直径 (m)', 'Dot diameter (m)', 'Diamètre des points (m)'], 0.06, 'num', ['物理大小固定 → 有 looming', 'Fixed physical size → looming cue', 'Taille physique fixe → indice de looming'], G8],
  ['flowSpeed', ['点速度 (m/s)', 'Dot speed (m/s)', 'Vitesse des points (m/s)'], 0, 'num', ['0 = 等于飞行基础速度', '0 = same as the base flight speed', '0 = vitesse de base du vol'], G8],
  ['flowGateN', ['每 N 帧显示 1 帧', 'Show 1 of every N frames', 'Afficher 1 image sur N'], 1, 'int', ['1 = 连续（运动能量最强）', '1 = continuous (strongest motion signal)', '1 = continu'], G8],

  ['mtBlock', ['测试组', 'Block', 'Bloc'], 'baseline',
    ['baseline:无适应基线|Baseline (no adaptation)|Ligne de base (sans adaptation)', 'Approaching:靠近适应|Toward adaptation|Adaptation au rapprochement', 'Receding:远离适应|Away adaptation|Adaptation à l’éloignement'],
    ['先做基线，再做适应组', 'Run the baseline first', 'Faire d’abord la ligne de base'], G7],
  ['mtMode', ['测试方式', 'Test method', 'Méthode de test'], 'simple',
    ['simple:简单版（只看有没有后效）|Simple (is there an aftereffect?)|Simple (y a-t-il un effet consécutif ?)', 'nulling:精细版（motion nulling，测后效大小）|Advanced (motion nulling, measures size)|Avancé (annulation, mesure la taille)'],
    ['简单版：测试点全部随机运动，只问看起来靠近还是远离', 'Simple: test dots are pure noise; only asks toward vs away', 'Simple : points test = bruit pur ; seule question : rapprochement ou éloignement'], G7],
  ['mtSimpleN', ['简单版 trial 数', 'Simple: number of trials', 'Simple : nombre d’essais'], 20, 'int', ['每组', 'Per block', 'Par bloc'], G7],
  ['mtNoise', ['测试噪声点', 'Test noise dots', 'Points de bruit du test'], 'static',
    ['static:静止（经典静态 MAE 测试，推荐）|Static (classic static MAE test, recommended)|Immobiles (test statique classique, recommandé)', 'moving:一半靠近一半远离|Half toward, half away|Moitié rapprochement, moitié éloignement'],
    ['一半靠近一半远离时，每只眼里的点同时向左和向右动，容易看成水平滑动', 'With half toward / half away, each eye sees dots moving both left and right, which tends to look like lateral sliding', 'Moitié / moitié : chaque œil voit des points aller à gauche et à droite (glissement latéral)'], G7],
  ['mtSimpleCoh', ['简单版测试一致性 (%)', 'Simple: test coherence (%)', 'Simple : cohérence du test (%)'], 0, 'num', ['0 = 纯噪声（推荐）；大于 0 时靠近 / 远离各一半', '0 = pure noise (recommended); >0: half toward, half away', '0 = bruit pur (recommandé) ; >0 : moitié rapprochement, moitié éloignement'], G7],
  ['mtInitAdapt', ['初始适应 (s)', 'Initial adaptation (s)', 'Adaptation initiale (s)'], 5, 'num', ['Czuba 用 100 s', 'Czuba used 100 s', 'Czuba : 100 s'], G7],
  ['mtTopUp', ['Top-up 适应 (s)', 'Top-up adaptation (s)', 'Adaptation de rappel (s)'], 5, 'num', ['Czuba 用 4 s', 'Czuba used 4 s', 'Czuba : 4 s'], G7],
  ['mtISI', ['间隔 (s)', 'Interstimulus interval (s)', 'Intervalle inter-stimulus (s)'], 1.25, 'num', '', G7],
  ['mtTestDur', ['测试刺激时长 (s)', 'Test duration (s)', 'Durée du test (s)'], 1, 'num', '', G7],
  ['mtLife', ['测试点寿命 (s)', 'Test dot lifetime (s)', 'Durée de vie des points test (s)'], 1, 'num', ['v2.12.1 起至少等于测试时长（测试中途不重生）', 'At least the test duration since v2.12.1 (no respawn during the test)', 'Au moins la durée du test depuis v2.12.1'], G7],
  ['mtCoh', ['精细版：一致性水平 (%)', 'Advanced: coherence levels (%)', 'Avancé : niveaux de cohérence (%)'], '5,20,50,80,95', 'text', ['靠近和远离各一组', 'Each used toward and away', 'Chacun en rapprochement et en éloignement'], G7],
  ['mtReps', ['精细版：每个水平重复次数', 'Advanced: repetitions per level', 'Avancé : répétitions par niveau'], 8, 'int', ['Czuba 用 12–24', 'Czuba used 12–24', 'Czuba : 12–24'], G7],
  ['mtUnsure', ['精细版：允许“无法确定”', 'Advanced: allow “unsure”', 'Avancé : autoriser « incertain »'], true, 'bool', ['简单版总是二选一。拟合时记 0.5；不勾选 = Czuba 的二选一', 'Scored 0.5; unchecked = Czuba’s 2AFC', 'Compté 0,5 ; décoché = choix forcé de Czuba'], G7],
  ['mtPractice', ['练习 trial 数', 'Practice trials', 'Essais d’entraînement'], 0, 'int', ['95% 一致性、有反馈、不计入数据', '95% coherence, with feedback, not analysed', 'Cohérence 95 %, avec rétroaction, non analysés'], G7],
  ['mtBreak', ['每隔多少 trial 休息', 'Break every N trials', 'Pause tous les N essais'], 20, 'int', ['休息后重新做初始适应；0 = 不休息', 'Initial adaptation repeated after a break; 0 = no breaks', 'Adaptation initiale refaite après la pause ; 0 = pas de pause'], G7],
  ['mtBeep', ['测试开始提示音', 'Beep at test onset', 'Bip au début du test'], true, 'bool', '', G7],
  ['mtLabels', ['显示阶段文字', 'Show phase labels', 'Afficher le nom des phases'], true, 'bool', ['在点区域上方', 'Above the dot field', 'Au-dessus du champ de points'], G7],
];
const DEFAULTS = Object.fromEntries(SCHEMA.map(s => [s[0], s[2]]));
const LS_KEY = 'preadapt_params_v5';  // v2.10.1：只保存和默认值不同的参数，以后改默认值会直接生效
const LS_OLD = 'preadapt_params_v4';  // 旧版保存的是全部参数（会把新默认值盖掉），迁移时只保留被试 / 条件这类字段
let P = loadParams();

function loadParams() {
  try {
    let st = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
    if (!st) { // 第一次用 v2.10.1：从旧存档只迁移这些字段，其余全部回到当前默认值
      const old = JSON.parse(localStorage.getItem(LS_OLD) || '{}'); st = {};
      for (const k of ['pid', 'session', 'cond', 'mtBlock']) if (k in old) st[k] = old[k];
      localStorage.setItem(LS_KEY, JSON.stringify(st));
    }
    return { ...DEFAULTS, ...st };
  } catch { return { ...DEFAULTS }; }
}
function saveParams() { try { localStorage.setItem(LS_KEY, JSON.stringify(Object.fromEntries(Object.entries(P).filter(([k, v]) => !(k in DEFAULTS) || DEFAULTS[k] !== v)))); } catch {} }
function markChanged(inp, key) { inp.closest('.row')?.classList.toggle('changed', P[key] !== DEFAULTS[key]); }

function buildForm() {
  const grid = document.getElementById('paramGrid');
  const groups = {};
  for (const s of SCHEMA) (groups[s[5][1]] ||= []).push(s);
  grid.innerHTML = '';
  for (const [g, items] of Object.entries(groups)) {
    const card = document.createElement('div'); card.className = 'card';
    const h = document.createElement('h2'); h.textContent = tr(items[0][5]); card.appendChild(h);
    for (const [key, label, , type, help] of items) {
      const row = document.createElement('div'); row.className = 'row';
      const lab = document.createElement('label'); lab.htmlFor = 'p_' + key; lab.textContent = tr(label);
      if (help) { const sm = document.createElement('small'); sm.textContent = tr(help); lab.appendChild(sm); }
      let inp;
      if (Array.isArray(type)) {
        inp = document.createElement('select');
        for (const o of type) { const k = o.indexOf(':'); const v = o.slice(0, k), t = tr(o.slice(k + 1).split('|')); const op = document.createElement('option'); op.value = v; op.textContent = t; inp.appendChild(op); }
        inp.value = P[key];
      } else {
        inp = document.createElement('input');
        if (type === 'bool') { inp.type = 'checkbox'; inp.checked = !!P[key]; }
        else { inp.type = type === 'text' ? 'text' : 'number'; if (type !== 'text') inp.step = 'any'; inp.value = P[key]; }
      }
      inp.id = 'p_' + key; inp.autocomplete = 'off';
      inp.addEventListener('change', () => {
        if (type === 'bool') P[key] = inp.checked;
        else if (type === 'int') P[key] = parseInt(inp.value, 10) || 0;
        else if (type === 'num') P[key] = parseFloat(inp.value) || 0;
        else P[key] = inp.value;
        saveParams(); updateStatus(); markChanged(inp, key);
      });
      row.appendChild(lab); row.appendChild(inp); card.appendChild(row); markChanged(inp, key);
    }
    grid.appendChild(card);
  }
}

// ------------------------------------------------------------------ 条件（手动选择）
const COND_NAME = { NoAdapt: ['无适应（注视点）', 'No adaptation (fixation)', 'Sans adaptation (point de fixation)'], StaticDots: ['静止 dots', 'Static dots', 'Points statiques'],
  Approaching: ['靠近 dots', 'Approaching dots', 'Points qui s’approchent'], Receding: ['远离 dots', 'Receding dots', 'Points qui s’éloignent'] };
const condName = c => tr(COND_NAME[c]);
function activeCondition() { return P.cond in COND_NAME ? P.cond : 'NoAdapt'; }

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
let ssqLang = lang; // 问卷语言跟随整页语言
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
  clr.onclick = () => clearSSQ(id);
  box.appendChild(clr);
  // v2.8.2：用 click 而不是 change 记录填写时间。表单不会自动清空，被试重新点了和上次相同的选项时 change 不触发，
  // 以前因此填写时间停在旧值上，看起来像没填。
  const touched = () => { ssqTime[id] = new Date().toISOString(); out.textContent = fmtSSQ(readSSQ(id)); if (id === 'ssqPost') attachPostSSQSoon(); };
  box.addEventListener('click', e => { if (e.target.type === 'radio') touched(); });
  box.addEventListener('change', touched);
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
  ssqLang = lang;
  const L = SSQ_TEXT[lang];
  document.getElementById('ssqTitle').textContent = L.title;
  document.getElementById('ssqInstr').textContent = L.instr;
  document.getElementById('ssqSource').textContent = L.source;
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
function clearSSQ(id) {
  document.querySelectorAll(`#${id} input[type=radio]`).forEach(r => r.checked = false); delete ssqTime[id];
  const out = document.getElementById(id + '_score'); if (out) out.textContent = fmtSSQ(readSSQ(id));
}
// v2.9：每个条件结束时，全部数据（含开始时的前测快照）自动存进本机数据库（IndexedDB）；之后填的后测自动并入这条记录。
// 前测表在条件结束后清空，后测表在下一个条件开始时清空，所以每个条件都必须重新填，不会再沿用上一次的答案。
function checkBeforeSession() { // 开始新条件前：前测要填完；上一个条件的后测要已经填好
  const msgs = [];
  if (!readSSQ('ssqPre').complete) msgs.push(L3('· SSQ 前测还没填完（每个条件开始前都要重新填）。', '· The pre-SSQ is not complete (fill it again before every condition).', '· Le SSQ pré n’est pas complet (à remplir avant chaque condition).'));
  if (lastFlight && !lastFlight.ssqPost?.complete) msgs.push(L3(`· 上一个条件（${condName(lastFlight.condition)}）的 SSQ 后测还没填完。开始后后测表会被清空，那一份后测就没有了。`,
    `· The post-SSQ of the previous condition (${condName(lastFlight.condition)}) is not complete. Starting clears the post form, so it would be missing.`,
    `· Le SSQ post de la condition précédente (${condName(lastFlight.condition)}) n’est pas complet. Commencer efface ce formulaire.`));
  if (msgs.length && !confirm(msgs.join('\n') + '\n\n' + L3('仍然开始吗？', 'Start anyway?', 'Commencer quand même ?'))) return false;
  clearSSQ('ssqPost'); lastFlight = null; return true;
}
function warnPostSSQ() { // 下载前：本条件结束后有没有填完后测
  if (log.meta.kind === 'mae_test' || !log.meta.endUtc) return true;
  const s = readSSQ('ssqPost');
  if (s.complete && s.filledUtc > log.meta.endUtc) return true;
  return confirm(L3('本条件的 SSQ 后测还没填完。\n不用担心：填完后会自动存进本机数据库，之后用“下载本被试全部数据 (zip)”也能拿到。\n\n仍然现在下载吗？',
    'The post-SSQ for this condition is not complete.\nIt is saved automatically to this browser once filled, and included in “Download all data (zip)”.\n\nDownload anyway?',
    'Le SSQ post de cette condition n’est pas complet.\nIl sera enregistré automatiquement une fois rempli et inclus dans « Tout télécharger (zip) ».\n\nTélécharger quand même ?'));
}

// ------------------------------------------------------------------ 本机数据库（IndexedDB）
const DB = (() => {
  let dbp = null;
  const open = () => dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('preadapt_data', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('records', { keyPath: 'id' });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const run = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => {
    const t = db.transaction('records', mode); const q = fn(t.objectStore('records')); let out;
    if (q) q.onsuccess = () => { out = q.result; };
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  }); };
  return { put: r => run('readwrite', s => s.put(r)), get: id => run('readonly', s => s.get(id)), all: () => run('readonly', s => s.getAll()), del: id => run('readwrite', s => s.delete(id)) };
})();
try { navigator.storage?.persist?.(); } catch {}
let lastFlight = null; // 最近结束的飞行条件记录（后测会并入它）
let lastSaved = null;  // 最近存好的记录（任何类型）
// 页面刷新后：如果最近一个条件的后测还没填完，后测仍然并入它
DB.all().then(rs => { const f = rs.filter(r => r.kind === 'flight').sort((a, b) => (a.startUtc < b.startUtc ? -1 : 1)).pop(); if (f && !f.ssqPost?.complete && !lastFlight) lastFlight = f; }).catch(() => {});
const clone = o => JSON.parse(JSON.stringify(o ?? null));
async function saveRecord() { // 条件 / 后效测试组结束时调用
  const kind = log.meta.kind === 'mae_test' ? 'mae_test' : 'flight';
  const rec = { id: fileBase(), kind, participant: log.meta.participant ?? P.pid, session: log.meta.session ?? P.session, condition: log.meta.condition, startUtc: log.meta.startUtc, endUtc: log.meta.endUtc,
    savedUtc: new Date().toISOString(), version: VERSION, meta: clone(log.meta), params: clone(log.meta.params || P), trials: clone(log.trials), events: clone(log.events), frames: log.frames.slice(),
    mae: clone(log.mae), maeTest: clone(log.maeTest || []), ssqPre: kind === 'flight' ? clone(log.meta.ssqPre) : null, ssqPost: null };
  try { await DB.put(rec); } catch (e) { console.error('DB save failed', e); alert(L3('本机保存失败，请马上用下面的按钮下载数据！', 'Saving to this browser failed: download the data now with the buttons below!', 'Échec de l’enregistrement local : téléchargez les données maintenant !') + '\n' + e); }
  lastSaved = rec;
  if (kind === 'flight') { lastFlight = rec; clearSSQ('ssqPre'); } // 前测已存快照；清空，逼下一个条件重新填
  refreshSaved();
  return rec;
}
let postTimer = null;
function attachPostSSQSoon() { clearTimeout(postTimer); postTimer = setTimeout(attachPostSSQ, 800); }
async function attachPostSSQ() { // 后测并入最近结束的条件
  if (!lastFlight || state.running) return;
  const s = readSSQ('ssqPost'); if (!s.filledUtc || s.filledUtc < lastFlight.endUtc) return;
  lastFlight.ssqPost = s; lastFlight.meta.ssqPost = s; lastFlight.savedUtc = new Date().toISOString();
  if (log.meta.startUtc === lastFlight.startUtc) log.meta.ssqPost = s;
  try { await DB.put(lastFlight); } catch (e) { console.error(e); }
  if (s.complete) uploadRecord(lastFlight, ['ssq.csv', 'session.json']);
  refreshSaved();
}
function ssqRowsOf(rec) {
  return [['pre', rec.ssqPre], ['post', rec.ssqPost]].map(([tp, s]) => {
    s = s || { items: Array(16).fill(null), answered: 0, filledUtc: '', language: '' };
    const row = { participant: rec.participant, session: rec.session, condition: rec.condition, condition_start_utc: rec.startUtc, condition_end_utc: rec.endUtc, timepoint: tp, ssq_language: s.language, filled_utc: s.filledUtc, answered: s.answered };
    SSQ_ITEMS.forEach(({ en }, i) => { row[`Q${i + 1}_${en.replace(/\*/g, '').replace(/[^A-Za-z]+/g, '_').replace(/_+$/, '')}`] = s.items[i] ?? ''; });
    Object.assign(row, { N_raw: s.N_raw ?? '', O_raw: s.O_raw ?? '', D_raw: s.D_raw ?? '', N: s.N ?? '', O: s.O ?? '', D: s.D ?? '', TS: s.TS ?? '' });
    return row;
  });
}
function paramRowsOf(params) { return SCHEMA.map(([key, label, def, type, help, group]) => ({ group: tr(group), key, label: tr(label), value: params[key], default: def, note: tr(help) })); }
function recordFiles(rec) { // 一条记录 → 各个文件（空的不要）
  const f = {};
  if (rec.kind === 'flight') { f['trials.csv'] = toCSV(rec.trials); f['ssq.csv'] = '\ufeff' + toCSV(ssqRowsOf(rec)); }
  else f['mae_test.csv'] = toCSV(rec.maeTest);
  if (rec.mae?.length) f['mae.csv'] = toCSV(rec.mae);
  f['events.csv'] = toCSV(rec.events);
  f['frames.csv'] = FRAME_HEADER + '\n' + rec.frames.join('\n') + '\n';
  f['params.csv'] = '\ufeff' + toCSV(paramRowsOf(rec.params));
  f['session.json'] = JSON.stringify(rec.meta, null, 2);
  return f;
}
async function uploadRecord(rec, only) { // 接了 server.py 时同步保存到电脑 data/
  let ok = 0;
  for (const [suffix, text] of Object.entries(recordFiles(rec))) {
    if (only && !only.includes(suffix)) continue;
    try { const r = await fetch('save?name=' + encodeURIComponent(rec.id + '_' + suffix), { method: 'POST', body: text }); if (r.ok) ok++; } catch {}
  }
  return ok;
}
const recLabel = r => r.kind === 'flight' ? condName(r.condition) : blockName(String(r.condition).replace('MAEtest-', '')) + ' (MAE)';
function overviewRows(recs) {
  return recs.map((r, i) => ({ order: i + 1, kind: r.kind, condition: r.condition, session: r.session, start_utc: r.startUtc, end_utc: r.endUtc,
    trials_completed: r.meta.trialsCompleted ?? '', aborted: r.meta.aborted ? 1 : 0,
    ssq_pre_complete: r.kind === 'flight' ? (r.ssqPre?.complete ? 1 : 0) : '', ssq_pre_TS: r.ssqPre?.TS ?? '',
    ssq_post_complete: r.kind === 'flight' ? (r.ssqPost?.complete ? 1 : 0) : '', ssq_post_TS: r.ssqPost?.TS ?? '', ssq_post_filled_utc: r.ssqPost?.filledUtc ?? '',
    fms: r.kind === 'flight' ? r.trials.map(t => t.fms).join(' ') : '',
    mae_p_toward: r.meta.simple ? r.meta.simple.p_toward : '', frames: r.frames.length, app_version: r.version }));
}
async function participantRecords(pid) { return (await DB.all()).filter(r => r.participant === pid).sort((a, b) => (a.startUtc < b.startUtc ? -1 : 1)); }
async function downloadAllZip() {
  const pid = P.pid, recs = await participantRecords(pid);
  if (!recs.length) { alert(L3(`本机没有被试 ${pid} 的数据。`, `No data for participant ${pid} in this browser.`, `Aucune donnée pour ${pid} dans ce navigateur.`)); return; }
  const files = [];
  for (const r of recs) for (const [suffix, text] of Object.entries(recordFiles(r))) files.push({ name: `${pid}/${r.id}/${r.id}_${suffix}`, data: text });
  const flights = recs.filter(r => r.kind === 'flight'), maes = recs.filter(r => r.kind === 'mae_test');
  files.push({ name: `${pid}/${pid}_overview.csv`, data: '\ufeff' + toCSV(overviewRows(recs)) });
  if (flights.length) {
    files.push({ name: `${pid}/${pid}_ssq_all.csv`, data: '\ufeff' + toCSV(flights.flatMap(ssqRowsOf)) });
    files.push({ name: `${pid}/${pid}_fms_all.csv`, data: toCSV(flights.flatMap(r => r.trials)) });
  }
  if (maes.length) files.push({ name: `${pid}/${pid}_mae_test_all.csv`, data: toCSV(maes.flatMap(r => r.maeTest)) });
  const ms = mtLoad().filter(r => r.participant === pid); if (ms.length) files.push({ name: `${pid}/${pid}_mae_summary.csv`, data: toCSV(ms) });
  downloadBlob(`${pid}_all_${new Date().toISOString().replace(/[:.]/g, '-')}.zip`, makeZip(files));
}
async function refreshSaved() {
  const el = document.getElementById('savedList'); if (!el) return;
  let recs = []; try { recs = await participantRecords(P.pid); } catch { el.textContent = L3('（浏览器不支持本机数据库）', '(local database unavailable)', '(base locale indisponible)'); return; }
  if (!recs.length) { el.textContent = L3(`本机还没有被试 ${P.pid} 的数据。`, `No data saved yet for participant ${P.pid}.`, `Aucune donnée pour ${P.pid}.`); return; }
  const t = u => u ? new Date(u).toLocaleTimeString() : '';
  el.textContent = recs.map((r, i) => {
    let line = `${i + 1}. ${t(r.startUtc)}  ${recLabel(r)}  S${r.session}  ${L3('trial', 'trials', 'essais')}: ${r.meta.trialsCompleted ?? 0}`;
    if (r.kind === 'flight') line += `   SSQ ${L3('前测', 'pre', 'pré')} ${r.ssqPre?.complete ? '✓ TS=' + r.ssqPre.TS : '✗'}   ${L3('后测', 'post', 'post')} ${r.ssqPost?.complete ? '✓ TS=' + r.ssqPost.TS : '✗ ' + L3('未填', 'missing', 'manquant')}`;
    else if (r.meta.simple) line += `   ${L3('靠近', 'toward', 'rapproch.')} ${r.meta.simple.n_toward}/${r.meta.simple.n}`;
    return line;
  }).join('\n');
}

// ------------------------------------------------------------------ zip（不压缩，store）
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function makeZip(files) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  const d = new Date(), dosT = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dosD = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const f of files) {
    const name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true); lh.setUint16(10, dosT, true); lh.setUint16(12, dosD, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    parts.push(lh, name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, dosT, true); ch.setUint16(14, dosD, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
    central.push(ch, name); off += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((a, p) => a + p.byteLength, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}
function downloadBlob(name, blob) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
}
function fmtSSQ(s) {
  const L = SSQ_TEXT[ssqLang], sub = { en: ['Nausea', 'Oculomotor', 'Disorientation', 'Total score'], zh: ['恶心', '眼动', '定向障碍', '总分'], fr: ['Nausée', 'Oculomoteur', 'Désorientation', 'Score total'] }[ssqLang];
  return `${L.answered} ${s.answered}/16${s.complete ? '' : ` (${L.incomplete})`}\n` +
    `${sub[0]} N = ${s.N.toFixed(2)}　${sub[1]} O = ${s.O.toFixed(2)}　${sub[2]} D = ${s.D.toFixed(2)}　${sub[3]} TS = ${s.TS.toFixed(2)}`;
}
function ssqRows() {
  if (lastFlight && log.meta.startUtc === lastFlight.startUtc) return ssqRowsOf(lastFlight);
  const cond = log.meta.condition || P.cond;
  return [['pre', 'ssqPre'], ['post', 'ssqPost']].map(([tp, id]) => {
    const s = (tp === 'pre' && log.meta.ssqPre) ? log.meta.ssqPre : readSSQ(id); // 前测用开始时的快照
    const row = { participant: P.pid, session: P.session, condition: cond, timepoint: tp, ssq_language: ssqLang, filled_utc: s.filledUtc, answered: s.answered };
    SSQ_ITEMS.forEach(({ en }, i) => { row[`Q${i + 1}_${en.replace(/\*/g, '').replace(/[^A-Za-z]+/g, '_').replace(/_+$/, '')}`] = s.items[i] ?? ''; });
    Object.assign(row, { N_raw: s.N_raw, O_raw: s.O_raw, D_raw: s.D_raw, N: s.N, O: s.O, D: s.D, TS: s.TS });
    return row;
  });
}
function paramRows() {
  return SCHEMA.map(([key, label, def, type, help, group]) => ({ group: tr(group), key, label: tr(label), value: P[key], default: def, note: tr(help) }));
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
    const s = (0.6 + rnd() * 1.2) * Math.min(1, P.tunnelR / 3); // v2.16.2：窄隧道里方块按半径缩小，不挡视线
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

// ------------------------------------------------------------------ v2.16 隧道 ↔ Czuba 速度匹配
// Czuba 适应只有双眼线索：两眼点反向水平运动，视差变化率 = 2 × 单眼速度。
// 隧道里同一片视野（Czuba 环形 czEccMin–czEccMax）的墙面点，靠近时也有视差变化；把它的视差变化率 / 2 当作“等效单眼速度”，和 czSpeed 直接比较。
// 直隧道近似（半径 R，速度 v，瞳距 0.063 m），按视野面积均匀取样，返回中位数（°/s）。随 v 线性变化。
function tunnelEquivSpeed(R = P.tunnelR, v = P.speed, eMin = P.czEccMin, eMax = P.czEccMax) {
  const I = 0.063, out = [], N = 60, dt = 1e-3;
  const cMin = Math.cos(eMax * D2R), cMax = Math.cos(eMin * D2R);
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
    const ct = cMin + (cMax - cMin) * (a + 0.5) / N, th = Math.acos(ct), ph = TAU * (b + 0.5) / N;
    const t = R / Math.sin(th), X = Math.sin(th) * Math.cos(ph) * t, Z = ct * t;
    const disp = z => Math.atan((X + I / 2) / z) - Math.atan((X - I / 2) / z);
    out.push(Math.abs(disp(Z - v * dt) - disp(Z)) / dt / 2 / D2R);
  }
  out.sort((x, y) => x - y);
  return out[out.length >> 1];
}
function speedToMatchCzuba(R = P.tunnelR) { return P.czSpeed / Math.max(1e-6, tunnelEquivSpeed(R, 1)); }

// 飞行时的中央注视点（头部锁定，v2.16）
const flightFixMark = new THREE.Group();
{
  const mat = new THREE.MeshBasicMaterial({ color: 0xff3030, fog: false, depthTest: false });
  const back = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, depthTest: false });
  const parts = [[1.3, 0.45, back, 998], [0.45, 1.3, back, 998], [1, 0.2, mat, 999], [0.2, 1, mat, 999]]; // 黑边 + 红十字，在黑白棋盘上都看得见
  for (const [w, h, m, ro] of parts) { const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); me.renderOrder = ro; flightFixMark.add(me); }
  flightFixMark.position.set(0, 0, -5); flightFixMark.scale.setScalar(2 * 5 * Math.tan(0.5 * D2R)); // 1°
  flightFixMark.visible = false; camera.add(flightFixMark);
}

// ------------------------------------------------------------------ 全视野光流 dots（v2.15）
// 密集 3D 点云，分布在视线周围的圆柱壳里（和飞行隧道覆盖同一片视野），以飞行速度靠近 / 远离。
// 物理大小固定，所以同时有 looming、双眼视差和单眼光流三种线索；默认连续显示（不隔帧）。
const flow = { active: false, mesh: null, n: 0, pos: null, mode: 'Static', group: new THREE.Group() };
scene.add(flow.group);
function buildFlow() {
  if (flow.mesh) { flow.group.remove(flow.mesh); flow.mesh.geometry.dispose(); }
  const n = Math.max(1, P.flowN); flow.n = n;
  flow.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), n);
  flow.mesh.frustumCulled = false; flow.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  flow.pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) flow.mesh.setColorAt(i, new THREE.Color(0, 0, 0));
  flow.mesh.visible = false; flow.group.add(flow.mesh);
}
const FLOW_BEHIND = 2;
function flowPlaceXY(i) { // 圆柱壳截面内面积均匀
  const a = Math.random() * TAU, r = Math.sqrt(P.flowRIn ** 2 + Math.random() * (P.flowROut ** 2 - P.flowRIn ** 2));
  flow.pos[i * 3] = Math.cos(a) * r; flow.pos[i * 3 + 1] = Math.sin(a) * r;
}
function startFlow(mode) {
  if (!flow.mesh || flow.n !== Math.max(1, P.flowN)) buildFlow();
  flow.mode = mode; flow.active = true;
  const head = headWorld();
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(rig.quaternion); fwd.y = 0;
  if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
  fwd.normalize();
  flow.group.position.copy(head.pos);
  flow.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), fwd);
  for (let i = 0; i < flow.n; i++) { flowPlaceXY(i); flow.pos[i * 3 + 2] = FLOW_BEHIND - Math.random() * (P.flowLen + FLOW_BEHIND); }
  updateFlow(0, 0);
}
function stopFlow() { flow.active = false; if (flow.mesh) flow.mesh.visible = false; }
function updateFlow(dt, frameNo) {
  if (!flow.active) return;
  const v = (P.flowSpeed > 0 ? P.flowSpeed : P.speed) * (flow.mode === 'Approaching' ? 1 : flow.mode === 'Receding' ? -1 : 0);
  const zFar = -P.flowLen, span = P.flowLen + FLOW_BEHIND;
  for (let i = 0; i < flow.n; i++) {
    const k = i * 3;
    let z = flow.pos[k + 2] + v * dt;
    if (z > FLOW_BEHIND) { z -= span; flowPlaceXY(i); } else if (z < zFar) { z += span; flowPlaceXY(i); }
    flow.pos[k + 2] = z;
    // 远处淡入（避免在远端突然出现），近处满亮度
    const g = THREE.MathUtils.clamp((z - zFar) / (0.25 * P.flowLen), 0, 1) * 0.85;
    const sc = g > 0.002 ? P.flowSize : 0;
    _dm.compose(_dv.set(flow.pos[k], flow.pos[k + 1], z), _dq, _ds.set(sc, sc, sc));
    flow.mesh.setMatrixAt(i, _dm);
    flow.mesh.setColorAt(i, _dc.setRGB(g, g, g, THREE.SRGBColorSpace));
  }
  flow.mesh.instanceMatrix.needsUpdate = true; flow.mesh.instanceColor.needsUpdate = true;
  flow.mesh.visible = (frameNo % Math.max(1, P.flowGateN)) === 0;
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
      const sp = lines.length > 5 ? 58 : 70;
      lines.forEach((l, i) => {
        const head = i === 0 && lines.length > 1; // 第一行是标题
        g.font = font(head ? 42 : (l.length > 46 ? 25 : 29), head ? 700 : 400);
        g.fillStyle = head ? '#e8eaee' : (i === lines.length - 1 && lines.length > 2 ? '#9aa1ad' : '#cfd3da');
        g.fillText(l, 512, 256 + (i - (lines.length - 1) / 2) * sp, 990);
      });
      tex.needsUpdate = true; place(); mesh.visible = true;
    },
    fms(v) {
      bg(); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#e8eaee'; g.font = font(38, 700); g.fillText(L3('现在有多恶心 / 不舒服？', 'How sick or uncomfortable do you feel right now?', 'À quel point vous sentez-vous malade ou inconfortable en ce moment ?'), 512, 70, 990);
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
      g.fillText(L3('0 = 完全没有不适', '0 = No sickness at all', '0 = Aucun malaise'), x0 - 15, 375);
      g.textAlign = 'right'; g.fillText(L3('20 = 非常恶心，快要吐了', '20 = Frank sickness', '20 = Nausée franche'), x0 + w + 15, 375);
      g.textAlign = 'center'; g.fillStyle = '#cfd3da'; g.font = font(26);
      g.fillText(L3('摇杆左右调整，扣扳机确认', 'Thumbstick left/right to adjust, trigger to confirm', 'Joystick gauche/droite pour ajuster, gâchette pour valider'), 512, 455, 990);
      tex.needsUpdate = true; mesh.visible = true;
    },
    choice(q, opts, sel, footer) {
      bg(); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#e8eaee'; g.font = font(38, 700); g.fillText(q, 512, 95, 990);
      opts.forEach((o, i) => {
        const x = 512 + (i - (opts.length - 1) / 2) * 300;
        g.fillStyle = i === sel ? '#4fb3e8' : '#2a2f3a'; g.beginPath(); g.roundRect(x - 135, 180, 270, 130, 18); g.fill();
        g.fillStyle = i === sel ? '#04121c' : '#e8eaee'; g.font = font(o.length > 12 ? 28 : 36, 700); g.fillText(o, x, 245, 255);
      });
      g.font = font(25); g.fillStyle = '#cfd3da';
      g.fillText(footer || L3('摇杆左右选择，扣扳机确认', 'Thumbstick left/right to choose, trigger to confirm', 'Joystick gauche/droite pour choisir, gâchette pour valider'), 512, 410, 990);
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
  let grip = false;
  if (session) for (const src of session.inputSources) {
    const gp = src.gamepad; if (!gp) continue;
    // xr-standard：axes[0..1] = 触摸板（HTC Vive 手柄），axes[2..3] = 摇杆（Quest / Index）。
    // Vive 手柄没有摇杆，[2..3] 恒为 0，所以两组都读，取偏移更大的一组（「下」= 按触摸板下半部分）。
    // Vive 触摸板手指一碰就有坐标，为避免误触，只有「按下」触摸板（buttons[2]）时才算方向输入。
    const isVive = src.profiles.some(p => p.includes('vive') || p.includes('touchpad'));
    const pairs = [[gp.axes[2] || 0, gp.axes[3] || 0]];            // 摇杆
    if (!isVive || gp.buttons[2]?.pressed) pairs.push([gp.axes[0] || 0, gp.axes[1] || 0]); // 触摸板
    for (const [ax, ay] of pairs) {
      if (Math.abs(ax) > Math.abs(x)) x = ax;
      if (Math.abs(ay) > Math.abs(yv)) yv = ay;
    }
    if (gp.buttons[0]?.pressed) trig = true;                      // 扳机
    if (gp.buttons[4]?.pressed) trig = true;                      // A / X 也可确认
    if (gp.buttons[5]?.pressed) bBtn = true;                      // B / Y = 被试要求停止
    if (isVive && gp.buttons[1]?.pressed) grip = true;            // Vive 握把：Vive 没有 B 键，握住握把 1 秒 = 要求停止
  }
  input.gripT = grip ? (input.gripT || 0) + dt : 0;
  if (input.gripT > 1 && !input.prev.gripStop) { bBtn = true; input.prev.gripStop = true; }
  if (!grip) input.prev.gripStop = false;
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
  const keys = [...new Set(rows.flatMap(r => Object.keys(r)))]; // 各行字段可能不同（简单版 / 精细版汇总）
  const esc = v => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return keys.join(',') + '\n' + rows.map(r => keys.map(k => esc(r[k])).join(',')).join('\n') + '\n';
}
function fileBase() { const c = log.meta.condition || P.cond; const ts = (log.meta.startUtc || new Date().toISOString()).replace(/[:.]/g, '-'); return `${P.pid}_S${P.session}_${c}_${ts}`; }
function backupTrials() { try { localStorage.setItem('preadapt_last_trials', JSON.stringify({ meta: log.meta, trials: log.trials, events: log.events })); } catch {} }
function download(name, text, type = 'text/csv') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
async function uploadAll() { // 若由 server.py 提供页面，自动保存到电脑的 data/ 目录（v2.9：上传刚存好的那条记录，后测填完会再传一次）
  return lastSaved ? uploadRecord(lastSaved) : 0;
}

// ------------------------------------------------------------------ 帧循环 / 等待
const waiters = [];
function waitUntil(fn) { return new Promise(res => waiters.push({ fn, res })); }
function waitSec(s) { const end = state.now + s * 1000; return waitUntil(() => state.now >= end || state.aborted); }
let lastT = null;
// 实测帧率：「每 3 帧画一次 dots」以 90 Hz 为前提（= 30 Hz）。Vive Pro 2 可设 90 或 120 Hz，所以把实测值记下来。
const fpsMeas = { t0: null, n: 0, hz: null, logged: false };
function measureFps(time) {
  if (fpsMeas.t0 === null) { fpsMeas.t0 = time; fpsMeas.n = 0; return; }
  fpsMeas.n++;
  if (time - fpsMeas.t0 >= 3000) {
    fpsMeas.hz = fpsMeas.n / ((time - fpsMeas.t0) / 1000); fpsMeas.t0 = time; fpsMeas.n = 0;
    if (log.meta) log.meta.measuredFps = +fpsMeas.hz.toFixed(1);
    if (state.running) logEvent('measured_fps', fpsMeas.hz.toFixed(1));
  }
}
renderer.setAnimationLoop((time) => {
  if (lastT === null) lastT = time;
  const dt = Math.min(0.1, Math.max(0, (time - lastT) / 1000)); lastT = time;
  state.now = time; state.frame++;
  if (renderer.xr.isPresenting) measureFps(time);
  pollXRInput(dt);
  if (state.running && input.stopReq) { input.stopReq = false; requestAbort('participant_button'); }
  if (flight.active) updateFlight(dt);
  updateDots(dt, state.frame);
  updateFlow(dt, state.frame);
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
  cz.age = new Float32Array(n); cz.life = new Float32Array(n); cz.sig = new Int8Array(n); cz.ndir = new Int8Array(n);
  cz.built = true;
}
function czPlace(i) { // 环形区域内面积均匀
  const a = P.czEccMin, b = P.czEccMax;
  const ecc = Math.sqrt(Math.random() * (b * b - a * a) + a * a) * D2R, ph = Math.random() * TAU;
  const r = P.czPlane * Math.tan(ecc);
  cz.x[i] = r * Math.cos(ph); cz.y[i] = r * Math.sin(ph);
}
function czRandomDisp() { return (Math.random() * 2 - 1) * P.czDisp * ARCMIN; }
// 测试点的起始视差：保证在寿命 / 测试时长内一直朝自己的方向连续运动，不会走出范围跳回另一端（v2.11）
function czTestDir(i) { return cz.sig[i] ? -Math.sign(cz.coh) : (P.mtNoise === 'moving' ? cz.ndir[i] : 0); } // 噪声点：v2.12 默认静止
function czTestDisp(i) {
  const dmax = P.czDisp * ARCMIN, s = czTestDir(i);
  if (s === 0) return czRandomDisp();
  const travel = 2 * P.czSpeed * D2R * P.mtTestDur;
  if (travel >= 2 * dmax) return s > 0 ? -dmax : dmax; // 测试太长、走不完：从范围一端出发，尽量晚跳回
  const lo = s > 0 ? -dmax : -dmax + travel, hi = s > 0 ? dmax - travel : dmax;
  return lo + Math.random() * (hi - lo);
}
// mode: 'fix'（只有注视和噪声）、'adapt'（dir: +1 靠近, -1 远离, 0 静止）、'test'（coh: -1..1，正 = 靠近）
function czStart(mode, opt = {}) {
  if (!cz.built) czBuild();
  // v2.13.1：已经在同方向适应中（例如初始适应直接接第 1 个 trial 的 top-up）就继续，不重新撒点，否则画面会整体“刷新”一次
  if (mode === 'adapt' && cz.mode === 'adapt' && cz.dir === (opt.dir ?? 0) && cz.group.visible) return;
  cz.mode = mode; cz.dir = opt.dir ?? 0; cz.coh = opt.coh ?? 0;
  const n = cz.n, nSig = Math.round(Math.abs(cz.coh) * n);
  for (let i = 0; i < n; i++) {
    cz.sig[i] = i < nSig ? 1 : 0;
    cz.ndir[i] = Math.random() < 0.5 ? -1 : 1;
    czPlace(i); cz.d[i] = mode === 'test' ? czTestDisp(i) : czRandomDisp();
    cz.life[i] = mode === 'test' ? Math.max(P.mtLife, P.mtTestDur + 0.5) : Infinity; // v2.12.1：寿命至少盖过整个测试，测试中途不重生
    cz.age[i] = 0; // v2.11：测试开始时所有点都是新的，寿命 ≥ 测试时长时整个测试中不重生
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
    else s = czTestDir(i); // 测试：信号点一致运动；噪声点各自随机一个固定方向（v2.10，以前每帧随机游走，看起来只是在闪）
    cz.d[i] += s * step;
    if (cz.d[i] > dmax) { cz.d[i] -= 2 * dmax; czPlace(i); }            // 走出体积：绕到另一端并随机换位置
    else if (cz.d[i] < -dmax) { cz.d[i] += 2 * dmax; czPlace(i); }
    if (cz.mode === 'test') { cz.age[i] += dt; if (cz.age[i] >= cz.life[i]) { cz.age[i] -= cz.life[i]; czPlace(i); cz.ndir[i] = Math.random() < 0.5 ? -1 : 1; cz.d[i] = czTestDisp(i); } }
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
const MT_BLOCK = { baseline: ['无适应基线', 'Baseline (no adaptation)', 'Ligne de base (sans adaptation)'], Approaching: ['靠近适应', 'Toward adaptation', 'Adaptation au rapprochement'], Receding: ['远离适应', 'Away adaptation', 'Adaptation à l’éloignement'] };
const blockName = b => tr(MT_BLOCK[b]);

async function askToward() { // 左 = 靠近，右 = 远离，下 / 扳机 = 无法确定（若允许；简单版总是二选一）
  const allowUnsure = P.mtUnsure && P.mtMode !== 'simple';
  const tw = L3('← 靠近', '← Toward', '← Rapprochement'), aw = L3('远离 →', 'Away →', 'Éloignement →'), un = L3('↓ 无法确定', '↓ Unsure', '↓ Incertain');
  const opts = allowUnsure ? [tw, un, aw] : [tw, aw];
  panel.place(); panel.choice(L3('点在靠近还是远离？', 'Were the dots moving toward you or away?', 'Les points se rapprochaient-ils ou s’éloignaient-ils ?'), opts, -1,
    allowUnsure ? L3('摇杆向左 / 向右直接作答；向下或扣扳机 = 无法确定', 'Stick left / right answers directly; down or trigger = unsure', 'Joystick à gauche / à droite pour répondre ; vers le bas ou gâchette = incertain')
               : L3('摇杆向左 / 向右直接作答', 'Stick left / right answers directly', 'Joystick à gauche / à droite pour répondre'));
  consumeConfirm(); consumeStep(); consumeDown();
  const t0 = state.now; let res = null;
  await waitUntil(() => {
    if (state.aborted) { res = { toward: '', label: '', rt: '' }; return true; }
    const s = consumeStep(), d = consumeDown(), c = consumeConfirm();
    if (state.now - t0 < 150) return false;
    const rt = ((state.now - t0) / 1000).toFixed(3);
    if (s < 0) { res = { toward: 1, label: 'toward', rt }; return true; }
    if (s > 0) { res = { toward: 0, label: 'away', rt }; return true; }
    if (allowUnsure && (d || c)) { res = { toward: 0.5, label: 'unsure', rt }; return true; }
    return false;
  });
  panel.hide(); return res;
}

async function mtTrial(dir, coh, idx, total, tag) { // 一个 trial：top-up → ISI → 测试 → 作答
  const lab = t => P.mtLabels ? t : '';
  const rec = { coherence: coh };
  if (dir !== 0) { czStart('adapt', { dir }); czCue('adapt', lab(`${L3('适应', 'Adapt', 'Adaptation')}   ${tag}${idx}/${total}`)); }
  else if (tag) { czStart('adapt', { dir: 0 }); czCue('adapt', lab(`${tag}${idx}/${total}`)); } // 练习：显示静止的点（和正式 trial 一样先看到点，但不产生适应）
  else { czStart('fix'); czCue('fix', lab(`${L3('准备', 'Get ready', 'Préparez-vous')}   ${tag}${idx}/${total}`)); }
  setPhase(tag ? 'mt_practice_topup' : 'mt_topup'); rec.t_topup = nowS().toFixed(4);
  await waitSec(P.mtTopUp); if (state.aborted) return null;
  czStart('fix'); czCue('fix', lab(`${tag}${idx}/${total}`)); setPhase(tag ? 'mt_practice_isi' : 'mt_isi');
  await waitSec(P.mtISI); if (state.aborted) return null;
  czStart('test', { coh }); czCue('test', lab(L3('测试', 'Test', 'Test'))); beep(); setPhase(tag ? 'mt_practice_test' : 'mt_test'); rec.t_test = nowS().toFixed(4);
  await waitSec(P.mtTestDur); if (state.aborted) return null;
  czStart('fix'); czCue('respond', lab(L3('请作答', 'Respond', 'Répondez'))); setPhase(tag ? 'mt_practice_response' : 'mt_response'); rec.t_response_on = nowS().toFixed(4);
  const r = await askToward();
  Object.assign(rec, { response_toward: r.toward, response: r.label, rt: r.rt });
  return rec;
}

async function mtInitialAdapt(dir, again) {
  if (dir === 0 || P.mtInitAdapt <= 0) return;
  czStart('fix'); czCue('fix', '');
  await waitConfirm([again ? L3('继续：先重新适应', 'Resume: adaptation first', 'Reprise : d’abord l’adaptation') : L3('开始：先适应', 'Start: adaptation first', 'Début : d’abord l’adaptation'),
    L3(`接下来 ${P.mtInitAdapt} s 只有运动的点，请一直盯住中央注视点`, `For ${P.mtInitAdapt} s you will see moving dots. Keep fixating the centre.`, `Pendant ${P.mtInitAdapt} s, vous verrez des points en mouvement. Gardez les yeux sur le centre.`), L3('扣扳机开始', 'Pull the trigger to start', 'Appuyez sur la gâchette pour commencer')]);
  setPhase('mt_init_adapt'); czStart('adapt', { dir }); czCue('adapt', P.mtLabels ? L3('适应', 'Adapt', 'Adaptation') : '');
  await waitSec(P.mtInitAdapt);
}

async function runMaeTest() {
  const block = P.mtBlock in MT_BLOCK ? P.mtBlock : 'baseline';
  const dir = block === 'Approaching' ? 1 : block === 'Receding' ? -1 : 0;
  const simple = P.mtMode === 'simple';
  let list = [];
  if (simple) { // 简单版：固定一个一致性（默认 0 = 纯噪声），> 0 时靠近 / 远离各一半
    const c = Math.max(0, Math.min(100, +P.mtSimpleCoh || 0)) / 100, n = Math.max(1, P.mtSimpleN | 0);
    for (let i = 0; i < n; i++) list.push(c === 0 ? 0 : (i % 2 ? -c : c));
  } else {
    const levels = String(P.mtCoh).split(/[,，\s]+/).map(Number).filter(v => isFinite(v) && v > 0).map(v => v / 100);
    for (let r = 0; r < Math.max(1, P.mtReps); r++) for (const l of levels) list.push(l, -l);
  }
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  Object.assign(log, { trials: [], frames: [], events: [], mae: [], maeTest: [] });
  state.running = true; state.aborted = false; state.trial = 0;
  log.meta = { version: VERSION, kind: 'mae_test', mode: simple ? 'simple' : 'nulling', startUtc: new Date().toISOString(), condition: 'MAEtest-' + block, participant: P.pid, session: P.session,
    block, params: { ...P }, userAgent: navigator.userAgent, xr: renderer.xr.isPresenting, frameRate: renderer.xr.getSession()?.frameRate ?? null };
  placeRigAtSegment(0); showScene(false);
  czStart('fix'); czCue('fix', '');
  const respLine = (P.mtUnsure && !simple) ? L3('作答：摇杆左 = 靠近，右 = 远离，下（或扳机）= 无法确定', 'Respond: stick left = toward, right = away, down (or trigger) = unsure', 'Réponse : joystick à gauche = rapprochement, à droite = éloignement, vers le bas (ou gâchette) = incertain')
                              : L3('作答：摇杆左 = 靠近，右 = 远离（必须二选一）', 'Respond: stick left = toward, right = away (forced choice)', 'Réponse : joystick à gauche = rapprochement, à droite = éloignement (choix forcé)')
    + (simple ? L3('。看不清时也凭第一感觉选一个', '. If unsure, go with your first impression', '. En cas de doute, suivez votre première impression') : '');
  await waitConfirm([L3('后效测试：', 'MAE test: ', 'Test de l’effet consécutif : ') + blockName(block),
    L3('请全程盯住中央的注视点，不要看别处', 'Keep your eyes on the central fixation point throughout.', 'Gardez les yeux sur le point de fixation central tout au long du test.'), L3('扣扳机继续', 'Pull the trigger to continue', 'Appuyez sur la gâchette pour continuer')]);
  await waitConfirm([L3('每个 trial 的顺序', 'Each trial', 'Déroulement d’un essai'),
    L3((dir !== 0 ? `① 适应 ${P.mtTopUp} s` : `① 准备 ${P.mtTopUp} s`) + ` → ② 空白 ${P.mtISI} s`,
       (dir !== 0 ? `(1) Adapt ${P.mtTopUp} s` : `(1) Get ready ${P.mtTopUp} s`) + ` → (2) blank ${P.mtISI} s`,
       (dir !== 0 ? `(1) Adaptation ${P.mtTopUp} s` : `(1) Préparation ${P.mtTopUp} s`) + ` → (2) écran vide ${P.mtISI} s`),
    L3(`③ 测试 ${P.mtTestDur} s${P.mtBeep ? '（开始时“嘀”一声）' : ''} → ④ 作答`,
       `(3) Test ${P.mtTestDur} s${P.mtBeep ? ' (beep at onset)' : ''} → (4) respond`,
       `(3) Test ${P.mtTestDur} s${P.mtBeep ? ' (bip au début)' : ''} → (4) réponse`), L3('扣扳机继续', 'Pull the trigger to continue', 'Appuyez sur la gâchette pour continuer')]);
  await waitConfirm([L3('只判断“测试”阶段的点', 'Judge only the dots during the test phase', 'Jugez uniquement les points de la phase de test'), respLine, L3('扣扳机继续', 'Pull the trigger to continue', 'Appuyez sur la gâchette pour continuer')]);
  logEvent('mae_test_start', block);

  // 练习（无适应、95% 一致性、有反馈、不计入数据）
  if (P.mtPractice > 0) {
    await waitConfirm([L3(`先做 ${P.mtPractice} 个练习`, `First, ${P.mtPractice} practice trials`, `D’abord, ${P.mtPractice} essais d’entraînement`),
      L3('练习会告诉你对错，正式测试不会', 'Practice gives feedback; the real test does not', 'L’entraînement indique si la réponse est correcte ; le test réel, non'), L3('扣扳机开始', 'Pull the trigger to start', 'Appuyez sur la gâchette pour commencer')]);
    for (let i = 0; i < P.mtPractice && !state.aborted; i++) {
      const coh = (i % 2 ? -1 : 1) * 0.95;
      const r = await mtTrial(0, coh, i + 1, P.mtPractice, L3('练习 ', 'Practice ', 'Entraînement '));
      if (!r) break;
      log.events.push({ t: nowS().toFixed(4), utc: new Date().toISOString(), trial: -(i + 1), event: 'practice', info: `coh=${coh};resp=${r.response}` });
      const ok = (coh > 0 && r.response === 'toward') || (coh < 0 && r.response === 'away');
      czCue('fix', '');
      await waitConfirm([ok ? L3('正确 ✓', 'Correct ✓', 'Correct ✓') : (r.response === 'unsure' ? L3('无法确定', 'Unsure', 'Incertain') : L3('错误 ✗', 'Incorrect ✗', 'Incorrect ✗')),
        coh > 0 ? L3('刚才的点在靠近', 'The dots were moving toward you', 'Les points se rapprochaient') : L3('刚才的点在远离', 'The dots were moving away', 'Les points s’éloignaient'), L3('扣扳机继续', 'Pull the trigger to continue', 'Appuyez sur la gâchette pour continuer')]);
    }
    if (!state.aborted) await waitConfirm([L3('练习结束，正式开始', 'Practice done. The test starts now.', 'Entraînement terminé. Le test commence.'),
      L3('不再有对错反馈', 'No more feedback', 'Plus de rétroaction'), L3('扣扳机继续', 'Pull the trigger to continue', 'Appuyez sur la gâchette pour continuer')]);
  }

  await mtInitialAdapt(dir, false);
  for (let k = 0; k < list.length && !state.aborted; k++) {
    if (P.mtBreak > 0 && k > 0 && k % P.mtBreak === 0) {
      czStart('fix'); czCue('fix', ''); setPhase('mt_break');
      await waitConfirm([L3('休息一下', 'Take a short break', 'Faites une courte pause'), L3(`已完成 ${k} / ${list.length}`, `${k} of ${list.length} done`, `${k} sur ${list.length} terminés`),
        L3('准备好后扣扳机继续', 'Pull the trigger when ready', 'Appuyez sur la gâchette quand vous êtes prêt(e)')]);
      await mtInitialAdapt(dir, true);
    }
    state.trial = k + 1;
    const r = await mtTrial(dir, list[k], k + 1, list.length, '');
    if (!r) break;
    log.maeTest.push({ participant: P.pid, session: P.session, block, trial: k + 1, ...r });
  }
  czStop();
  if (simple) return finishSimple(block);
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
  await saveRecord();
  state.aborted = false; setPhase('mt_end');
  const pseTxt = fit ? `PSE = ${(fit.pse * 100).toFixed(1)}%` : 'PSE: –';
  if (state.desktop || renderer.xr.isPresenting) await waitConfirm([L3('后效测试结束，谢谢！', 'MAE test finished. Thank you!', 'Test terminé. Merci !'),
    pseTxt + L3('（正值 = 需要更多“靠近”一致性才能抵消）', ' (positive = more toward coherence needed to null)', ' (positif = plus de cohérence en rapprochement nécessaire pour annuler)')]);
  finishMae();
}

// ---- 简单版统计：精确二项检验（对 50%）和 Fisher 精确检验（对基线），双侧
function lnFact(n) { let s = 0; for (let i = 2; i <= n; i++) s += Math.log(i); return s; }
function lnChoose(n, k) { return lnFact(n) - lnFact(k) - lnFact(n - k); }
function binomTest(k, n) { // H0: p = 0.5，双侧（把概率 ≤ 观测值概率的结果都加起来）
  if (!n) return NaN; const pk = x => Math.exp(lnChoose(n, x) - n * Math.LN2), p0 = pk(k);
  let p = 0; for (let x = 0; x <= n; x++) { const q = pk(x); if (q <= p0 * (1 + 1e-9)) p += q; } return Math.min(1, p);
}
function fisherTest(k1, n1, k2, n2) { // 2×2 表，双侧
  if (!n1 || !n2) return NaN; const K = k1 + k2, N = n1 + n2;
  const pr = x => Math.exp(lnChoose(n1, x) + lnChoose(n2, K - x) - lnChoose(N, K)), p0 = pr(k1);
  let p = 0; for (let x = Math.max(0, K - n2); x <= Math.min(K, n1); x++) { const q = pr(x); if (q <= p0 * (1 + 1e-9)) p += q; } return Math.min(1, p);
}
const fmtP = p => isFinite(p) ? (p < 0.001 ? '< 0.001' : p.toFixed(3)) : '–';
async function finishSimple(block) {
  const done = log.maeTest.filter(t => t.response_toward !== '');
  const n = done.length, k = done.filter(t => t.response_toward === 1).length;
  const pB = binomTest(k, n);
  log.meta.endUtc = new Date().toISOString(); log.meta.trialsCompleted = n; log.meta.aborted = state.aborted; log.meta.abortReason = state.abortReason;
  log.meta.simple = { coherence: (+P.mtSimpleCoh || 0) / 100, n, n_toward: k, p_toward: n ? k / n : null, p_binom_vs_50: pB };
  if (n) { const all = mtLoad(); all.push({ participant: P.pid, session: P.session, block, mode: 'simple', coherence: (+P.mtSimpleCoh || 0) / 100, n, n_toward: k, p_toward: +(k / n).toFixed(4), p_binom_vs_50: +pB.toFixed(4), utc: log.meta.endUtc }); mtSave(all); }
  logEvent('mae_test_end', state.aborted ? 'aborted' : 'completed');
  await saveRecord();
  state.aborted = false; setPhase('mt_end');
  if (state.desktop || renderer.xr.isPresenting) await waitConfirm([L3('后效测试结束，谢谢！', 'MAE test finished. Thank you!', 'Test terminé. Merci !'),
    L3(`回答“靠近”：${k} / ${n}`, `“Toward” answers: ${k} / ${n}`, `Réponses « rapprochement » : ${k} / ${n}`)]);
  state.running = false; czStop(); panel.hide(); showScene(false);
  const s = renderer.xr.getSession(); if (s) { try { await s.end(); } catch {} }
  document.body.classList.remove('running');
  const box = document.getElementById('resultBox'); box.style.display = 'block';
  document.getElementById('resultText').textContent =
    `${L3('后效测试（简单版）：', 'MAE test (simple): ', 'Test de l’effet consécutif (simple) : ')}${blockName(block)}\n${L3('完成 trial：', 'Trials completed: ', 'Essais terminés : ')}${n}${log.meta.aborted ? ' (' + L3('中止', 'aborted', 'interrompu') + ': ' + log.meta.abortReason + ')' : ''}` +
    `\n${L3('回答“靠近”的比例', 'Proportion of “toward” answers', 'Proportion de réponses « rapprochement »')}: ${k}/${n} = ${n ? (100 * k / n).toFixed(0) : '–'}%  (${L3('与 50% 比较', 'vs 50%', 'contre 50 %')}: ${L3('二项检验', 'binomial test', 'test binomial')} p = ${fmtP(pB)})` +
    mtSummaryText();
  const nUp = await uploadAll();
  document.getElementById('resultText').textContent += '\n' + (nUp ? L3(`已自动保存 ${nUp} 个文件到电脑的 data/ 目录。`, `${nUp} files saved automatically to data/ on the computer.`, `${nUp} fichiers enregistrés automatiquement dans data/ sur l’ordinateur.`)
    : L3('（未连接 server.py，请点下面按钮下载数据）', '(server.py not connected: use the buttons below to download the data)', '(server.py non connecté : utilisez les boutons ci-dessous pour télécharger les données)'));
  window.scrollTo(0, 0);
}

function mtSummaryText() {
  const simpleRows = mtLoad().filter(r => r.participant === P.pid && r.mode === 'simple');
  if (simpleRows.length) {
    const last = {}; for (const r of simpleRows) last[r.block] = r;
    let s = '\n\n' + L3('本被试简单版后效测试（每组取最近一次）：', 'Simple MAE blocks for this participant (latest of each):', 'Blocs simples pour ce participant (le plus récent de chaque) :');
    for (const [b, r] of Object.entries(last)) s += `\n  ${blockName(b)}: ${L3('靠近', 'toward', 'rapprochement')} ${r.n_toward}/${r.n} = ${(100 * r.p_toward).toFixed(0)}%  (${L3('对 50%', 'vs 50%', 'contre 50 %')} p = ${fmtP(r.p_binom_vs_50)})`;
    if (last.baseline) for (const b of ['Approaching', 'Receding']) if (last[b]) {
      const r = last[b], q = last.baseline;
      s += `\n  ${blockName(b)} − ${blockName('baseline')}: ${(100 * (r.p_toward - q.p_toward)).toFixed(0)} ${L3('个百分点', 'percentage points', 'points de pourcentage')}  (${L3('Fisher 精确检验', 'Fisher exact test', 'test exact de Fisher')} p = ${fmtP(fisherTest(r.n_toward, r.n, q.n_toward, q.n))})`;
    }
    s += '\n  ' + L3('预期：靠近适应后回答“靠近”变少（后效是反方向的），远离适应后变多。', 'Expected: fewer “toward” answers after toward adaptation (the aftereffect goes the other way), more after away adaptation.', 'Attendu : moins de « rapprochement » après adaptation au rapprochement (l’effet va dans l’autre sens), plus après adaptation à l’éloignement.');
    return s + mtNullingSummary();
  }
  return mtNullingSummary();
}
function mtNullingSummary() {
  const rows = mtLoad().filter(r => r.participant === P.pid && r.mode !== 'simple');
  if (!rows.length) return '';
  const last = {}; for (const r of rows) last[r.block] = r;
  let s = '\n' + L3('本被试已完成的后效测试（每种取最近一次）：', 'Completed MAE blocks for this participant (latest of each):', 'Blocs terminés pour ce participant (le plus récent de chaque) :');
  for (const [b, r] of Object.entries(last)) s += `\n  ${blockName(b)}: PSE = ${(r.pse * 100).toFixed(1)}%, ${L3('斜率', 'slope', 'pente')} β = ${r.beta}, n = ${r.n}`;
  if (last.baseline) for (const b of ['Approaching', 'Receding']) if (last[b])
    s += `\n  ${L3('后效大小', 'MAE size', 'Taille de l’effet consécutif')} (${blockName(b)} − ${blockName('baseline')}): ${((last[b].pse - last.baseline.pse) * 100).toFixed(1)}%`;
  return s;
}

// ------------------------------------------------------------------ 实验流程
function showScene(on) { world.visible = on; }

async function runAdapter(cond, dur = P.adaptDur) {
  if (P.adapter === 'czuba') {
    if (cond === 'NoAdapt') czStart('fix');
    else czStart('adapt', { dir: cond === 'Approaching' ? 1 : cond === 'Receding' ? -1 : 0 });
    await waitSec(dur); czStop(); return;
  }
  if (cond === 'NoAdapt') { showFixation(true); await waitSec(dur); showFixation(false); return; }
  const mode = cond === 'Approaching' ? 'Approaching' : cond === 'Receding' ? 'Receding' : 'Static';
  if (P.adapter === 'flow') startFlow(mode); else startDots(mode);
  if (P.fixAll) showFixation(true);
  await waitSec(dur);
  stopDots(); stopFlow(); showFixation(false);
}

async function runFlight(seg) {
  placeRigAtSegment(seg);
  showScene(true); flightFixMark.visible = !!P.flightFix;
  flight.active = true;
  await waitUntil(() => flight.t >= P.flightDur || state.aborted);
  flight.active = false; flightFixMark.visible = false;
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
  await waitConfirm([L3('飞行预览', 'Flight preview', 'Aperçu du vol'), L3(`扣扳机 / 按 Enter 播放 ${P.flightDur} s 飞行`, `Trigger / Enter: play the ${P.flightDur}-s flight`, `Gâchette / Entrée : lancer le vol de ${P.flightDur} s`)]);
  while (!state.aborted) {
    await runFlight(0);
    await waitConfirm([L3('预览结束', 'Preview finished', 'Aperçu terminé'), L3('扣扳机再播放一次；B 键 / Esc 退出', 'Trigger: play again; B / Esc: exit', 'Gâchette : rejouer ; B / Échap : quitter')]);
  }
  finish(false);
}

async function runDotsPreview() {
  state.running = true; state.previewOnly = true; state.aborted = false;
  const cond = P.cond === 'NoAdapt' ? 'Approaching' : P.cond;
  placeRigAtSegment(0);
  await waitConfirm([L3('Dots 预览：', 'Dots preview: ', 'Aperçu des points : ') + condName(cond),
    L3(`扣扳机 / 按 Enter 播放 ${P.adaptDur} s（条件取“实验条件”的选择）`, `Trigger / Enter: play ${P.adaptDur} s (uses the selected condition)`, `Gâchette / Entrée : lancer ${P.adaptDur} s (selon la condition choisie)`)]);
  while (!state.aborted) {
    await runAdapter(cond);
    await waitConfirm([L3('预览结束', 'Preview finished', 'Aperçu terminé'), L3('扣扳机再播放一次；B 键 / Esc 退出', 'Trigger: play again; B / Esc: exit', 'Gâchette : rejouer ; B / Échap : quitter')]);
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
  await waitConfirm([L3('准备好后扣扳机开始', 'Pull the trigger when ready', 'Appuyez sur la gâchette quand vous êtes prêt(e)'),
    L3('每次：先看点 → 再看一段飞行 → 给恶心程度打分', 'Each trial: dots → a short flight → rate your sickness', 'Chaque essai : points → court vol → évaluez votre malaise'),
    L3('任何时候想停止，请按 B/Y 键或摘下头显', 'To stop at any time, press B/Y or remove the headset', 'Pour arrêter à tout moment, appuyez sur B/Y ou retirez le casque')]);
  logEvent('session_start', cond);

  let lastFms = 0, stopped = false;
  for (let trial = 1; trial <= P.nTrials && !state.aborted; trial++) {
    state.trial = trial;
    const rec = { participant: P.pid, session: P.session, condition: cond, adapter: P.adapter, trial, utc_start: new Date().toISOString() };
    setPhase('blank'); rec.t_blank = nowS().toFixed(4);
    showScene(false); await waitSec(P.preBlank); if (state.aborted) break;

    const seg = (trial - 1) % segStarts.length;
    placeRigAtSegment(seg); // 让适应刺激的方向 = 接下来的飞行方向
    setPhase(trial === 1 && P.initAdapt > 0 ? 'adapt_initial' : 'adapt'); rec.t_adapt = nowS().toFixed(4);
    rec.adapt_dur = P.adaptDur + (trial === 1 ? Math.max(0, P.initAdapt) : 0); // v2.15：第 1 个 trial 前加初始长适应
    await runAdapter(cond, rec.adapt_dur); rec.t_adapt_end = nowS().toFixed(4); if (state.aborted) break;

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
    await waitConfirm([L3('接下来：判断点的运动方向', 'Next: judge the motion of the dots', 'Ensuite : jugez le mouvement des points'),
      L3('先看运动的点，再看静止的点', 'First moving dots, then static dots', 'D’abord des points en mouvement, puis des points immobiles'),
      L3('请回答静止的点“看起来”在怎么动', 'How do the static dots appear to move?', 'Comment les points immobiles semblent-ils bouger ?')]);
    for (let i = 1; i <= P.maeProbes && !state.aborted; i++) {
      state.trial = 1000 + i;
      setPhase('mae_blank'); placeRigAtSegment(0); await waitSec(P.preBlank);
      setPhase('mae_adapt'); const tA = nowS(); await runAdapter(cond);
      setPhase('mae_test'); const tT = nowS();
      if (P.adapter === 'czuba') czStart('test', { coh: 0 }); else if (P.adapter === 'flow') startFlow('Static'); else startDots('Static'); // v2.15：测试点和适应刺激同一种
      if (P.fixAll && P.adapter !== 'czuba') showFixation(true);
      await waitSec(P.maeTestDur); stopDots(); stopFlow(); czStop(); showFixation(false);
      setPhase('mae_response');
      const probeOpts = [L3('靠近', 'Approaching', 'Se rapprochent'), L3('不动', 'Not moving', 'Immobiles'), L3('远离', 'Receding', 'S’éloignent')];
      const c = await askChoice(L3('静止的点看起来在…', 'The static dots appear to be…', 'Les points immobiles semblent…'), probeOpts);
      log.mae.push({ participant: P.pid, session: P.session, condition: cond, probe: i, t_adapt: tA.toFixed(4), t_test: tT.toFixed(4), response: ['Approaching', 'Not moving', 'Receding'][probeOpts.indexOf(c.value)] ?? '', rt: c.rt });
      setPhase('iti'); await waitSec(P.iti);
    }
  }
  log.meta.endUtc = new Date().toISOString();
  log.meta.trialsCompleted = log.trials.length;
  log.meta.stoppedByRule = stopped;
  log.meta.aborted = state.aborted; log.meta.abortReason = state.abortReason;
  log.meta.lastFms = lastFms;
  logEvent('session_end', state.aborted ? 'aborted' : stopped ? 'stop_rule' : 'completed');
  await saveRecord();
  state.aborted = false;
  if (state.desktop || renderer.xr.isPresenting) await waitConfirm([L3('实验结束，谢谢！', 'Session finished. Thank you!', 'Session terminée. Merci !'),
    L3('请摘下头显（扣扳机 / Enter 返回）', 'Please remove the headset (trigger / Enter to return)', 'Veuillez retirer le casque (gâchette / Entrée pour revenir)')]);
  finish(true);
}

async function finishMae() {
  state.running = false; czStop(); panel.hide(); showScene(false);
  const s = renderer.xr.getSession(); if (s) { try { await s.end(); } catch {} }
  document.body.classList.remove('running');
  const box = document.getElementById('resultBox'); box.style.display = 'block';
  const f = log.meta.fit, b = log.meta.block;
  document.getElementById('resultText').textContent =
    `${L3('后效测试：', 'MAE test: ', 'Test de l’effet consécutif : ')}${blockName(b)}\n${L3('完成 trial：', 'Trials completed: ', 'Essais terminés : ')}${log.meta.trialsCompleted}${log.meta.aborted ? ' (' + L3('中止', 'aborted', 'interrompu') + ': ' + log.meta.abortReason + ')' : ''}` +
    (f ? `\nPSE = ${(f.pse * 100).toFixed(1)}%  (${L3('偏移', 'shift', 'décalage')} α = ${(f.alpha * 100).toFixed(1)}%, ${L3('斜率', 'slope', 'pente')} β = ${f.beta.toFixed(3)}); ${L3('“无法确定”记 0.5', '“unsure” scored 0.5', '« incertain » compté 0,5')}`
       : '\n' + L3('数据不足，无法拟合', 'Not enough data to fit', 'Pas assez de données pour l’ajustement')) +
    `\n${L3('无法确定', 'Unsure', 'Incertain')}: ${log.meta.nUnsure ?? 0}` + (log.meta.fitExcludingUnsure ? `; ${L3('剔除后', 'excluding unsure', 'sans les « incertain »')}: PSE = ${(log.meta.fitExcludingUnsure.pse * 100).toFixed(1)}%` : '') +
    (f && (Math.abs(f.pse) > 0.95 || f.beta < 0.5) ? '\n' + L3('注意：拟合不可靠（PSE 超出测试范围或斜率过平），可能是作答随机或 trial 太少。', 'Warning: unreliable fit (PSE outside the tested range or flat slope); responses may be random or there are too few trials.', 'Attention : ajustement peu fiable (PSE hors de la plage testée ou pente trop faible) ; réponses peut-être aléatoires ou trop peu d’essais.') : '') +
    mtSummaryText();
  const n = await uploadAll();
  document.getElementById('resultText').textContent += '\n' + (n ? L3(`已自动保存 ${n} 个文件到电脑的 data/ 目录。`, `${n} files saved automatically to data/ on the computer.`, `${n} fichiers enregistrés automatiquement dans data/ sur l’ordinateur.`)
    : L3('（未连接 server.py，请点下面按钮下载数据）', '(server.py not connected: use the buttons below to download the data)', '(server.py non connecté : utilisez les boutons ci-dessous pour télécharger les données)'));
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
    `${L3('条件：', 'Condition: ', 'Condition : ')}${condName(log.meta.condition)}\n${L3('完成 trial：', 'Trials completed: ', 'Essais terminés : ')}${log.meta.trialsCompleted}/${P.nTrials}` +
    `${log.meta.stoppedByRule ? ' (' + L3('达到停止阈值', 'stop threshold reached', 'seuil d’arrêt atteint') + ')' : ''}${log.meta.aborted ? ' (' + L3('中止', 'aborted', 'interrompu') + ': ' + log.meta.abortReason + ')' : ''}\nFMS: ${fmsList}\n${L3('帧记录', 'Frame rows', 'Lignes d’images')}: ${log.frames.length}`;
  const n = await uploadAll();
  document.getElementById('resultText').textContent += '\n' + (n ? L3(`已自动保存 ${n} 个文件到电脑的 data/ 目录。`, `${n} files saved automatically to data/ on the computer.`, `${n} fichiers enregistrés automatiquement dans data/ sur l’ordinateur.`)
    : L3('（未连接 server.py，请点下面按钮下载数据）', '(server.py not connected: use the buttons below to download the data)', '(server.py non connecté : utilisez les boutons ci-dessous pour télécharger les données)'));
  window.scrollTo(0, 0);
}

// 结果下载（后测 SSQ 填完后再下载 session.json 即可包含后测）
document.getElementById('dlTrials').onclick = () => download(fileBase() + '_trials.csv', toCSV(log.trials));
document.getElementById('dlFrames').onclick = () => download(fileBase() + '_frames.csv', FRAME_HEADER + '\n' + log.frames.join('\n') + '\n');
document.getElementById('dlEvents').onclick = () => download(fileBase() + '_events.csv', toCSV(log.events) + (log.mae.length ? '\n' + toCSV(log.mae) : ''));
function stampBase() { return log.meta.startUtc ? fileBase() : `${P.pid}_S${P.session}_${P.cond}_${new Date().toISOString().replace(/[:.]/g, '-')}`; }
document.getElementById('dlMaeTest').onclick = () => download(stampBase() + '_mae_test.csv', toCSV(log.maeTest || []));
document.getElementById('dlMaeSummary').onclick = () => download(`${P.pid}_mae_summary.csv`, toCSV(mtLoad().filter(r => r.participant === P.pid)));
document.getElementById('dlSSQ').onclick = () => warnPostSSQ() && download(stampBase() + '_ssq.csv', '\ufeff' + toCSV(ssqRows()));
document.getElementById('dlParams').onclick = () => download(stampBase() + '_params.csv', '\ufeff' + toCSV(paramRows()));
document.getElementById('dlParamsJson').onclick = () => download(stampBase() + '_params.json', JSON.stringify({ version: VERSION, savedUtc: new Date().toISOString(), params: P }, null, 2), 'application/json');
document.getElementById('dlAll').onclick = () => {
  if (!warnPostSSQ()) return;
  log.meta.ssqPost = readSSQ('ssqPost');
  download(stampBase() + '_all.json', JSON.stringify({ version: VERSION, exportedUtc: new Date().toISOString(), participant: P.pid, session: P.session, condition: log.meta.condition || P.cond,
    params: P, ssq: { pre: log.meta.ssqPre || readSSQ('ssqPre'), post: readSSQ('ssqPost') }, session_meta: log.meta, trials: log.trials, events: log.events, mae: log.mae }, null, 2), 'application/json');
};
document.getElementById('dlZip').onclick = () => downloadAllZip().catch(e => alert('zip: ' + e));
document.getElementById('dlMeta').onclick = async () => {
  if (!warnPostSSQ()) return;
  log.meta.ssqPost = readSSQ('ssqPost');
  download(fileBase() + '_session.json', JSON.stringify(log.meta, null, 2), 'application/json');
  try { await fetch('save?name=' + encodeURIComponent(fileBase() + '_session.json'), { method: 'POST', body: JSON.stringify(log.meta, null, 2) }); } catch {}
};

// ------------------------------------------------------------------ 启动
const statusEl = document.getElementById('status');
let xrSupported = false;
function updateStatus() {
  refreshSaved();
  const c = activeCondition();
  statusEl.textContent = (xrSupported ? L3('✓ 支持 WebXR，可以进入 VR。', '✓ WebXR supported: ready to enter VR.', '✓ WebXR pris en charge : prêt pour la RV.') :
      L3('✗ 暂未检测到 immersive-vr（Quest：请用 Quest 浏览器通过 https 或 localhost 打开；PC 头显：先启动 SteamVR 并确认头显已识别，页面会自动重新检测，也可以直接点「进入 VR」试试）。可以先用桌面测试。', '✗ This browser does not support immersive-vr (open the page in the Quest browser over https or localhost). The desktop test is available.',
         '✗ Ce navigateur ne prend pas en charge immersive-vr (ouvrez la page dans le navigateur du Quest en https ou localhost). Le test sur ordinateur reste disponible.')) +
    `\n${L3('适应刺激：', 'Adapter: ', 'Stimulus d’adaptation : ')}${tr(P.adapter === 'czuba' ? ['Czuba 2011 复刻', 'Czuba 2011 replication', 'Réplication de Czuba 2011'] : ['原论文 dots', 'Paper dots', 'Points de l’article'])}` +
    `\n${L3(`本次 session 条件：${condName(c)}（被试 ${P.pid}，第 ${P.session} 次）`, `This session: ${condName(c)} (participant ${P.pid}, session ${P.session})`, `Cette session : ${condName(c)} (participant ${P.pid}, session ${P.session})`)}` +
    (P.adapter === 'czuba' ? (() => { const e = tunnelEquivSpeed(); return '\n' + L3(
      `速度匹配：隧道在 Czuba 环形区（${P.czEccMin}–${P.czEccMax}°）的双眼深度运动 ≈ ${e.toFixed(2)}°/s（等效单眼，中位数），Czuba 适应 = ${P.czSpeed}°/s（${(P.czSpeed / e).toFixed(1)} 倍）`,
      `Speed match: tunnel binocular motion-in-depth in the Czuba annulus (${P.czEccMin}–${P.czEccMax}°) ≈ ${e.toFixed(2)}°/s (equivalent monocular, median); Czuba adapter = ${P.czSpeed}°/s (${(P.czSpeed / e).toFixed(1)}×)`,
      `Vitesses : tunnel ≈ ${e.toFixed(2)}°/s (équivalent monoculaire, médiane) ; adaptation Czuba = ${P.czSpeed}°/s (${(P.czSpeed / e).toFixed(1)}×)`); })() : '') +
    (c === 'NoAdapt' ? '\n' + L3('注意：这个条件没有 dots，适应阶段只显示注视十字。想看 dots 请用「预览 dots」。', 'Note: this condition has no dots, only the fixation cross. Use “Preview dots” to see the dots.', 'Remarque : cette condition n’a pas de points, seulement la croix de fixation. Utilisez « Aperçu des points » pour voir les points.') : '');
}
async function prepare() { saveParams(); buildWorld(); buildDots(); buildFlow(); czBuild(); }

async function enterVR(fn) {
  await prepare();
  if (!navigator.xr) throw new Error(L3('浏览器没有 WebXR（navigator.xr 不存在）', 'navigator.xr is missing', 'navigator.xr absent'));
  const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
  try { await renderer.xr.setSession(session); }
  catch (e) { try { await session.end(); } catch {} throw e; }
  // 只有运行时报告支持该帧率时才设置（Quest 支持；SteamVR 通常不报告，帧率由 SteamVR 设置决定）
  try { if (session.supportedFrameRates?.includes(P.fps)) await session.updateTargetFrameRate(P.fps); } catch {}
  fpsMeas.t0 = null; fpsMeas.hz = null;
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

document.getElementById('btnVR').onclick = () => checkBeforeSession() && enterVR(runSession).catch(e => { statusEl.textContent = L3('进入 VR 失败：', 'Failed to enter VR: ', 'Impossible d’entrer en RV : ') + e.message; });
document.getElementById('btnDesk').onclick = () => checkBeforeSession() && enterDesktop(runSession);
document.getElementById('btnPreview').onclick = () => (xrSupported ? enterVR(runPreview) : enterDesktop(runPreview)).catch(e => { statusEl.textContent = L3('失败：', 'Failed: ', 'Échec : ') + e.message; });
document.getElementById('btnDots').onclick = () => (xrSupported ? enterVR(runDotsPreview) : enterDesktop(runDotsPreview)).catch(e => { statusEl.textContent = L3('失败：', 'Failed: ', 'Échec : ') + e.message; });
document.getElementById('btnMae').onclick = () => (initAudio(), 0) || (xrSupported ? enterVR(runMaeTest) : enterDesktop(runMaeTest)).catch(e => { statusEl.textContent = L3('失败：', 'Failed: ', 'Échec : ') + e.message; });
// v2.15 增强方案：更强、更“前后向”的致晕飞行 + 与飞行匹配的全视野光流适应 + 初始长适应。数值是推测，需要 pilot 调
// v2.16.2：保持 Czuba 适应和已验证的 3°/s（用户选定）；33 m/s 用户觉得太快 → 隧道再窄到 0.8 m，匹配速度 ≈ 9.3 m/s（比原来的 12 还慢）；
// 晕动来源偏向前后向（0.2 Hz 速度振荡 + 加减速脉冲），旋转不加大；飞行时显示中央注视点
const ENHANCED = { adapter: 'czuba', czSpeed: 3, initAdapt: 30, nTrials: 12, tunnelR: 0.6, speedOscA: 0.5, speedOscF: 0.2, pulseDv: 3, pulseTimes: '1,2.5,4',
  pulseW: 0.4, rampIn: 0, flightFix: true };
document.getElementById('btnEnhanced').onclick = () => { Object.assign(P, ENHANCED); P.speed = +speedToMatchCzuba().toFixed(1); saveParams(); buildForm(); updateStatus(); };
document.getElementById('btnMatch').onclick = () => { P.speed = +speedToMatchCzuba().toFixed(1); saveParams(); buildForm(); updateStatus(); };
document.getElementById('btnReset').onclick = () => { P = { ...DEFAULTS }; saveParams(); buildForm(); updateStatus(); };

// ------------------------------------------------------------------ 整页语言切换（中文 / English / Français）
const UI = {
  pageTitle: ['短时 Pre-adaptation 晕动实验', 'Short pre-adaptation VIMS experiment', 'Expérience courte de pré-adaptation au cybermalaise'],
  h1: ['短时 Pre-adaptation 晕动实验', 'Short pre-adaptation experiment', 'Expérience courte de pré-adaptation'],
  subtitle: ['视觉诱发晕动症（VIMS）', 'Visually induced motion sickness (VIMS)', 'Cybermalaise induit visuellement (VIMS)'],
  intro: ['每个 trial：黑屏 → 5 s 适应刺激（默认，可调）（dots / 注视点）→ 5 s 致晕飞行 → FMS 打分。一次 session 只跑一个条件。',
          'Each trial: blank → 5-s adaptation (default, adjustable) (dots / fixation) → 5-s nauseogenic flight → FMS rating. One condition per session.',
          'Chaque essai : écran noir → adaptation de 5 s (par défaut, réglable) (points / fixation) → vol nauséogène de 5 s → évaluation FMS. Une condition par session.'],
  btnVR: ['进入 VR 开始实验', 'Enter VR and start', 'Entrer en RV et commencer'],
  btnDesk: ['桌面测试（不戴头显）', 'Desktop test (no headset)', 'Test sur ordinateur (sans casque)'],
  btnDots: ['预览 dots', 'Preview dots', 'Aperçu des points'],
  btnMae: ['后效测试', 'MAE test', 'Test de l’effet consécutif'],
  btnPreview: ['只预览 5 s 飞行', 'Preview the 5-s flight', 'Aperçu du vol de 5 s'],
  btnReset: ['恢复默认参数', 'Reset to defaults', 'Paramètres par défaut'],
  btnEnhanced: ['应用增强方案（Czuba 适应 + 速度匹配的隧道）', 'Apply enhanced preset (Czuba adapter + speed-matched tunnel)', 'Appliquer le préréglage renforcé'],
  btnMatch: ['隧道速度匹配 Czuba 速度', 'Match tunnel speed to Czuba speed', 'Assortir la vitesse du tunnel'],
  results: ['本次结果', 'Session results', 'Résultats de la session'],
  dlTrials: ['下载 trials.csv', 'Download trials.csv', 'Télécharger trials.csv'],
  dlFrames: ['下载 frames.csv', 'Download frames.csv', 'Télécharger frames.csv'],
  dlEvents: ['下载 events.csv', 'Download events.csv', 'Télécharger events.csv'],
  dlMaeTest: ['下载后效测试数据', 'Download MAE test data', 'Télécharger les données du test'],
  dlMaeSummary: ['下载后效汇总', 'Download MAE summary', 'Télécharger le résumé du test'],
  dlMeta: ['下载 session.json', 'Download session.json', 'Télécharger session.json'],
  ssqScoring: ['计分：Kennedy et al. (1993)。', 'Scoring: Kennedy et al. (1993).', 'Cotation : Kennedy et al. (1993).'],
  downloads: ['数据下载', 'Downloads', 'Téléchargements'],
  dlIntro: ['随时可下载。SSQ 文件含前测、后测每题原始分和 N/O/D/TS 计分；参数文件含当前全部实验参数。',
            'Available at any time. The SSQ file contains raw item scores and N/O/D/TS for pre and post; the parameter file contains all current settings.',
            'Disponible à tout moment. Le fichier SSQ contient les scores bruts par item et N/O/D/TS avant et après ; le fichier de paramètres contient tous les réglages actuels.'],
  savedIntro: ['本机已保存（每个条件 / 每组后效测试结束时自动保存全部数据；SSQ 后测填完自动并入对应条件；刷新页面也不会丢）。被试 ID 改了，这里就显示那个被试的。',
               'Saved in this browser (all data are saved automatically when each condition / MAE block ends; the post-SSQ is attached to its condition when filled; survives page reloads). Shows the participant ID currently entered.',
               'Enregistré dans ce navigateur (sauvegarde automatique à la fin de chaque condition / bloc ; le SSQ post est rattaché à sa condition ; survit au rechargement). Affiche le participant saisi.'],
  dlZip: ['下载本被试全部数据 (zip)', 'Download all data for this participant (zip)', 'Tout télécharger pour ce participant (zip)'],
  dlSSQ: ['下载 SSQ 数据 (.csv)', 'Download SSQ data (.csv)', 'Télécharger les données SSQ (.csv)'],
  dlParams: ['下载参数设置 (.csv)', 'Download parameters (.csv)', 'Télécharger les paramètres (.csv)'],
  dlParamsJson: ['下载参数设置 (.json)', 'Download parameters (.json)', 'Télécharger les paramètres (.json)'],
  dlAll: ['下载全部（SSQ + 参数 + 实验数据，.json）', 'Download everything (SSQ + parameters + data, .json)', 'Tout télécharger (SSQ + paramètres + données, .json)'],
  version: ['版本', 'Version', 'Version'],
  offline: ['已缓存，可离线', 'Offline ready', 'Disponible hors ligne'],
};
let offlineReady = false;
function setVersionPill() { document.getElementById('ver').textContent = `${tr(UI.version)} v${VERSION}` + (offlineReady ? ' · ' + tr(UI.offline) : ''); }
function applyLang(l) {
  if (LANGS.includes(l)) lang = l;
  try { localStorage.setItem('preadapt_lang', lang); } catch {}
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;
  document.title = tr(UI.pageTitle);
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = tr(UI[el.dataset.i18n]); });
  document.querySelectorAll('#langSwitch button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang ? 'true' : 'false'));
  buildForm(); setSSQLang(lang); updateStatus(); setVersionPill();
}
buildSSQ('ssqPre'); buildSSQ('ssqPost');
document.querySelectorAll('#langSwitch button').forEach(b => b.onclick = () => applyLang(b.dataset.lang));
applyLang(lang);
// WebXR 检测：页面打开时、头显连接状态变化时（devicechange）、窗口重新获得焦点时都会重新检测。
// 即使没检测到，「进入 VR」按钮仍可点（SteamVR 有时要等头显被识别后才报告支持）。
async function detectXR() {
  try { xrSupported = !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-vr')); } catch { xrSupported = false; }
  document.getElementById('btnVR').disabled = !navigator.xr;
  updateStatus();
}
detectXR();
navigator.xr?.addEventListener('devicechange', detectXR);
window.addEventListener('focus', () => { if (!document.body.classList.contains('running')) detectXR(); });
// 离线缓存：https 或 localhost 下注册 service worker，第一次联网打开后即可离线使用
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('./sw.js').then(() => {
    offlineReady = true; setVersionPill();
  }).catch(() => {});
}
window.__preadapt = { P, log, state, flight, dots, input, cz, logisticFit }; // 调试用
