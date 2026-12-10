# 短时 Pre-adaptation 晕动实验（WebXR，Quest 3 浏览器直接运行）

界面、按钮、VR 内提示和问卷均为中英文对照。The interface, buttons, in-VR prompts and questionnaire are bilingual (Chinese / English).

## 文件
- `index.html` + `app.js`：实验程序（three.js r160，已放在 `lib/`，不需要联网）
- `server.py`：本地服务器，提供页面并把数据自动存到 `data/`
- `lib/three.module.js`：three.js（MIT 许可）

## 在 Quest 3 上运行（推荐：USB + localhost，数据自动存到电脑）
WebXR 只能在 https 或 localhost 下使用，所以用 adb 端口转发最简单：
1. Quest 3 开启开发者模式，USB 连接电脑，电脑装好 adb（Meta Quest Developer Hub 或 Android platform-tools 都带）。
2. 在这个文件夹里运行：`python server.py`
3. 另开一个终端：`adb reverse tcp:8000 tcp:8000`
4. 在 Quest 浏览器打开 `http://localhost:8000`，点「进入 VR 开始实验」。
5. 结束后数据自动保存在电脑的 `data/` 文件夹（trials / frames / events / mae / session.json）。

不想接线：把整个文件夹上传到任意 https 静态托管（GitHub Pages 公开仓库、Netlify Drop 等），在 Quest 浏览器打开网址即可。此时数据不会自动上传，结束后在页面上点「下载」按钮，文件保存在 Quest 的 Download 文件夹（可用 USB 拷出）。

## 一次 session 的流程
1. 实验者在网页上填被试 ID、第几次 session，手动选择本次实验条件（顺序平衡请自行安排），被试填 SSQ 前测。
2. 进入 VR → 被试扣扳机开始。
3. 每个 trial（默认 12 个）：黑屏 0.5 s → 适应刺激 3 s → 致晕飞行 5 s → 黑屏 0.2 s → FMS 打分（摇杆左右，扳机确认）→ ITI 1 s。
4. FMS ≥ 停止阈值（默认 15）、被试按 B/Y 键或实验者按 Esc 即结束。
5. 摘下头显后填 SSQ 后测，点「下载 session.json」（会写入后测分数，接了 server.py 也会自动保存）。

## 条件
| 条件 | 3 s 适应阶段 |
|---|---|
| NoAdapt | 黑背景 + 白色注视点 |
| StaticDots | 静止 dots（同样的包络和闪烁） |
| Approaching | 靠近 dots |
| Receding | 远离 dots |

条件每次 session 手动选择。默认 12 个 trial（12 × 5 s = 60 s，与论文每次 60 s 飞行一致）。

## 致晕飞行（全部可在网页上调）
- 窄隧道（半径 3 m）+ 高对比棋盘格纹理 + 彩色光环 + 漂浮方块，光流很强
- 基础速度 12 m/s，±35% 速度波动（0.5 Hz）+ 两次加速脉冲（1.5 s、3.5 s，+8 m/s）
- Roll ±15° / Yaw ±10° 正弦振荡（0.2 Hz），Pitch ±5°（0.25 Hz）
- 上下颠簸 6 cm（1.6 Hz）、左右摆动 25 cm（0.3 Hz）、镜头抖动
- 路径弯曲；6 段不同路段按 trial 轮换，所有条件完全一样（固定随机种子）
- Yaw 振荡时视线方向和运动方向不一致，这本身就会加重冲突

建议先 pilot 2–3 人：用「只预览 5 s 飞行」调参数，目标是无适应条件下 10–15 个 trial 后 FMS 达到中等水平（约 5–10），但不要太多人提前触发停止阈值。

## Dots 参数（默认 = 论文）
100 个球（一半浅灰一半深灰），前向圆锥半角 40°，初始 3–8 m（体积均匀采样），生成时视角 0.10–0.20°（±20%），3 s sin² 透明度包络（独立相位），每 3 帧显示 1 帧。中央排除角 > 0 即为 peripheral。两个方向都只在 3–8 m 内运动：靠近从 8 m 走到 3 m 后回到 8 m，远离从 3 m 走到 8 m 后回到 3 m，互为时间反演；回到另一端时保留该点的大小和透明度相位，不会重新淡入。点速度默认 6 m/s（论文是 = V0，可改）。

## SSQ 与下载
- SSQ 为完整 16 项，中英文对照（症状和 0–3 等级均为双语），计分按 Kennedy et al. (1993)：N = 9.54×ΣN，O = 7.58×ΣO，D = 13.92×ΣD，TS = 3.74×(ΣN+ΣO+ΣD)。
- 页面「数据下载」区随时可下载：SSQ 数据（前测/后测每题原始分 + 计分，csv，Excel 可直接打开中文）、参数设置（csv / json）、全部数据（SSQ + 参数 + trial + 事件，一个 json）。

## 数据文件
- `*_trials.csv`：每个 trial 一行：各阶段时间戳（秒，页面时钟）、UTC 开始时间、路段号、飞行距离、FMS、起始值、反应时、是否超时
- `*_frames.csv`：每帧一行：头部位置/四元数、rig 位置/欧拉角、当前速度和 roll/yaw 指令、dots 是否绘制
- `*_events.csv`：阶段切换、开始/结束、停止/中止原因
- `*_mae.csv`：MAE 检验（若开启）：静止点看起来「靠近 / 不动 / 远离」
- `*_ssq.csv`：前测/后测每题原始分、ΣN/ΣO/ΣD、N/O/D/TS
- `*_params.csv`：全部参数（当前值和默认值）
- `*_session.json`：全部参数、条件、SSQ 前测/后测（含 N/O/D/TS）、帧率、浏览器信息

## 桌面测试时看不到 dots？
- 拉丁方下被试 1 的第 1 次 session 是「无适应」条件，本来就没有 dots，只有注视点（页面顶部会提示）。
- 论文的点只有 0.1–0.2°，桌面显示器上只有 1–2 个像素。桌面模式默认把点放大 15 倍（可调），VR 中始终用论文大小。每 3 帧显示 1 帧在桌面和 VR 中都保持不变。
- 注视十字默认 3° 视角，放在 5.5 m（3 m 和 8 m 的中点），两者都可调。默认在所有条件的适应阶段都显示（「dots 条件也显示注视十字」可关闭）。
- 用「预览 dots」按钮可以单独看 3 s dots（条件取“手动条件”）。

## 已知限制
- 只在桌面 Chrome 里测试过完整流程，尚未在真机 Quest 3 上测试，请先自己戴上跑一遍。
- 帧率默认请求 90 Hz（Quest 浏览器默认 72 Hz）；实际帧率写在 session.json 里。
- 数据也会在浏览器 localStorage 里备份最后一次的 trials/events。

## Czuba 2011 复刻模式（v2.0）Czuba et al. (2011) replication mode
- 参数「适应刺激类型 Adapter type」选「Czuba 2011 复刻」后，主实验 3 s 适应阶段改用 Czuba 的刺激；「无适应」条件只显示注视和噪声纹理。
- 刺激（Czuba et al., 2011, J Vis 11(10):18）：80 对点（一半亮一半暗，亮度比按论文 124.25 / 61.40 / 0.55 cd/m²），中灰背景，点 0.15°，环形 2.5–8°，视差 ±72 arcmin，单眼速度 0.6°/s、两眼相反（点大小不变，只有 CD + IOVD 线索），越界后绕回另一端并随机换位置（寿命 2 s）。注视：中央亮点 + 0.5° 方框 + nonius 线（水平黑、竖直红，两半分别给左右眼），注视点周围（<0.75°）和环外（>9.8°）为零视差 1/f 噪声。
- 实现：WebXR 左右眼分别绘制（three.js layer 1/2），头部锁定，相当于 VR 里的立体镜；注视平面 1.5 m（±72 arcmin 远端视差要求 ≤ 3 m）。桌面模式只显示左眼图像（点和注视标记放大，仅供预览）。
- 与原论文的差异：初始适应默认 3 s（论文 100 s），top-up 默认 3 s（论文 4 s），显示设备为 Quest 3 而非 CRT 立体镜。

## 后效测试（motion nulling）MAE test
- 按 Czuba et al. (2011) / Blake & Hiris (1993)：初始适应 → 每个 trial：top-up 适应 → 1.25 s 间隔 → 1 s 测试刺激 → 2AFC（摇杆左 = 靠近，右 = 远离）。
- 测试刺激：一致性 ±5/20/50/80/95%（信号点朝靠近或远离一致运动，噪声点在深度方向随机游走），测试点寿命 250 ms，方法为恒定刺激法、随机顺序。
- 测试组：无适应基线、靠近适应、远离适应（建议先做基线，各组之间休息）。
- 结束后网页当场拟合 logistic：p(靠近) = 1 / (1 + exp(−2β(x + α)))，PSE = −α；后效大小 = 适应组 PSE − 基线 PSE（靠近适应后应为正值）。
- 数据：`*_mae_test.csv`（每个 trial 的一致性、作答、反应时、时间戳），`session.json` 中含拟合结果；「下载后效汇总」给出该被试所有组的 PSE。
