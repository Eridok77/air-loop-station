# AGENTS.md — AIR LOOP 工程协作与开发规范

本文件为所有参与 **AIR LOOP** 项目的 AI Coding Agent 与工程师提供最高优先级的架构约束、美学红线与验收标准。**在修改任何代码前，请务必先阅读本文件，并对照 [`PROJECT.md`](./PROJECT.md) 与 [`docs/UI_DESIGN.md`](./docs/UI_DESIGN.md)。**

---

## 1. 项目核心身份与美学铁律（不可违背）

本项目采用**风格 2：复古模拟硬件 / 胡桃木录音棚风（Vintage Analog Studio）**，基准参考图位于 [`docs/assets/style2_vintage_analog_concept.jpg`](./docs/assets/style2_vintage_analog_concept.jpg)。

### 严格禁止（Hard Visual Bans）
- **严禁赛博霓虹风格**：禁止出现任何荧光青（`#00ffff`）、赛博紫（`#a855f7`）、霓虹粉渐变、电子网格地板或发光的 3D 骨架/线框手模型。
- **严禁廉价 AI 模板 UI**：禁止滥用大圆角渐变卡片、毛玻璃过度堆叠、浮夸霓虹外发光按钮或占位符假数据。
- **严禁廉价 HUD 喧宾夺主**：屏幕视觉重心必须是 3D 胡桃木与拉丝黑铝实体硬件；顶部与角落 HUD 必须克制、低饱和、符合专业发烧模拟音频器材工业设计语言。

### 必须坚守的视觉原则
- **真实实体材质**：润油美国胡桃木侧板、拉丝黑阳极氧化铝面板、哑光黄铜拨杆与铭牌、沟槽电木旋钮、温润琥珀背光模拟 VU 表、铜钢琴弦。
- **克制的空间交互反馈**：隔空手势仅通过**温润琥珀色光学聚焦光环（Optical Focus Halo）**、精细准星十字与硬件实体响应（旋钮转动、琴弦震动、按键下压背光）反馈，严禁夸张特效。

---

## 2. 架构红线与模块职责边界

代码严格按领域分目录存放，禁止跨层耦合：

| 目录 | 职责 | 严格禁止 |
| :--- | :--- | :--- |
| `src/audio/` | Tone.js 音频合成、Transport 节拍调度、64 步量化叠录、FX 链与 `.webm` 录音导出 | 禁止 import `react`、`three` 或操作 DOM |
| `src/vision/` | MediaPipe `HandLandmarker`、帧节流、One Euro/EMA 滤波、左右手状态机 | 禁止 import `react`、`tone` 或直接修改音频参数 |
| `src/input/` | 汇总摄像头手势与鼠触 3D Raycast 事件，输出统一交互指令 | 禁止包含渲染代码或音频合成逻辑 |
| `src/scene/` | Three.js 场景、程序化 PBR 材质、硬件建模、VU Canvas 纹理、琴弦物理振动 | 禁止在每帧循环里创建新材质/几何体/Vector3（避免 GC 卡顿） |
| `src/store/` | 领域类型契约与低频离散状态 Store | 禁止将 60fps 高频坐标/电平写入 React State |
| `src/components/` | 极简录音棚 HUD（顶栏、摄像头监控小窗、启动遮罩、手势提示抽屉） | 单组件代码行数原则上不超过 200 行；禁止硬编码零散颜色 hex，统一用 `tokens.css` 变量 |

---

## 3. 核心工程约束

### 3.1 高频与低频状态严格隔离
- **高频通道（60fps，Mutable Ref / 回调直连）**：
  - 左手高度 / 滤波目标值、右手 3D 空间投影坐标、琴弦振幅、双 VU 指针实时 dB 值、光学聚焦光环位置。
  - 绝不触发 `setState` 或 React 重渲染。
- **低频通道（Store -> React）**：
  - 音频引擎电源状态（`poweredOn`）、播放状态（`isPlaying`）、曲风（`genre`）、BPM、调式（`scale`）、4 条音轨的开关与变体、叠录状态（`isOverdubbing`）、量化开关（`quantizeEnabled`）、录音导出状态（`isRecordingMix`）、摄像头状态（`cameraStatus`）。

### 3.2 音频引擎规范（Tone.js）
- **零外部音频文件依赖**：所有鼓组、贝斯、和弦与主旋律琴弦均由 Tone.js 实时合成，保证离线可用、秒级启动。
- **参数平滑防爆音**：所有连续参数（Filter Frequency、Resonance、Drive、Reverb Wet、Beat Drop Gain）必须使用 `.rampTo(value, 0.04)` 或 `.linearRampToValueAtTime()`，禁止瞬时跳变产生电流咔哒声（Zipper Noise）。
- **AudioContext 安全解锁**：未收到用户首次手势/点击前不得调用发声逻辑；解锁逻辑必须幂等。
- **自动量化与防重叠**：`OverdubLooper` 将 4 小节划分为 64 个 16 分音符步进，新录音符吸附到最近步进并去重，且维护独立 Undo 栈（按每次录音片段或最近音符撤销）。

### 3.3 视觉追踪与手势容错规范（MediaPipe）
- **帧率预算**：摄像头采集使用 `640×360`（16:9），MediaPipe 推理节流在 `24–30fps`，渲染帧（60fps）之间使用 One Euro Filter 插值平滑。
- **手势防抖与滞回（Hysteresis）**：
  - 捏合触发阈值（如 `< 0.045`）与释放阈值（如 `> 0.070`）必须分离；
  - 左手握拳 Beat Drop 必须有约 `80ms` 的确认防抖，避免手掌微弯误静音；
  - 划弦碰撞使用**相邻帧线段与琴弦相交检测**，而非单点命中，防止快速挥手漏触发；同一根弦设置 `90ms` 重触发冷却时间。
- **优雅降级**：无摄像头、非 HTTPS 或用户拒绝权限时，不得崩溃或弹窗轰炸，必须在右下角 `CAM TRACKING` 胶囊内显示清晰状态，同时保证鼠标/触控可 100% 操作所有功能。

### 3.4 Three.js 3D 舞台与资源释放
- 所有 `WebGLRenderer`、`Geometry`、`Material`、`CanvasTexture`、`PMREMGenerator` 必须在模块 `.dispose()` 时彻底释放，防止 React StrictMode 双挂载导致显存泄漏。
- `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))`，严禁无上限拉满 DPR 拖垮核显。
- 3D 面板所有文字丝印、刻度与 VU 表盘均通过高分辨率离屏 `CanvasTexture`（带 `anisotropy`）绘制，保持文字锐利清晰。

### 3.5 前端 UI 与无障碍规范
- 所有颜色、圆角、字号、间距必须引用 `src/styles/tokens.css` 中的语义变量。
- 所有 React HUD 交互控件必须使用原生 `<button>` / `<input>`，具备完整键盘焦点（Tab 可达）、`aria-label`、`aria-pressed` 与明确状态文字/图标（不单靠颜色区分状态）。
- 所有异步状态（摄像头加载中、权限被拒、音频未解锁、录音导出中）必须具备清晰克制的视觉反馈。

---

## 4. 代码风格与命名约定

- **语言**：TypeScript Strict Mode（`"strict": true`），禁止使用 `any`（万不得已需注明原因并用 `unknown` 收窄）。
- **文件命名**：
  - React 组件：`PascalCase.tsx`（如 `TopControlBar.tsx`）
  - 引擎/类模块：`PascalCase.ts`（如 `AudioEngine.ts`）
  - 工具/常量/Hook：`camelCase.ts`（如 `scales.ts`、`useWorkstationStore.ts`）
- **提交与变更原则**：
  - 变更前确认受影响模块是否破坏四层边界；
  - 每次新增视觉/交互功能后，同步更新 `PROJECT.md` 或 `docs/UI_DESIGN.md`（如有规格变动）。

---

## 5. 验收与自检清单（Definition of Done）

在声明任何功能模块或版本完成前，必须逐项通过：

- [ ] `npx tsc --noEmit` 零类型错误。
- [ ] `npm run build` 生产构建成功，无打包报错。
- [ ] 浏览器打开无未捕获 Console Error / WebGL Warning。
- [ ] **无摄像头纯鼠触完整闭环**：可启动音频、切换 3 套曲风、调节 BPM/调式、独立开关 4 条音轨与切 Pattern、拨动 6 根物理琴弦、开启自动量化叠录并 Undo/Clear、拖动 Filter/Drive/Reverb 旋钮、触发 Beat Drop、导出 `.webm` 混音文件。
- [ ] **摄像头隔空闭环**：开启摄像头后右下角小窗可正常预览并支持折叠；左手上下平滑扫频滤波、握拳触发 Beat Drop；右手划弦发声且 3D 琴弦物理震动、捏合可切换音轨按键。
- [ ] **视觉还原核查**：整体色调、材质质感（胡桃木 / 拉丝黑铝 / 琥珀 VU 表 / 铜弦 / 光学焦点光环）严格符合 [`docs/UI_DESIGN.md`](./docs/UI_DESIGN.md)，无任何赛博蓝紫霓虹污染。
- [ ] **响应式与无障碍核查**：在 `1440px`、`1024px`、`768px` 及窄屏触控下布局不重叠不溢出；HUD 控件支持键盘导航且对比度达标。
