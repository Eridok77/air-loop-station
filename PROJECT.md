# AIR LOOP — 复古模拟隔空 Loop 音乐工作站（整体项目文档）

> **版本**: v1.0 规格基线  
> **定位**: PC 桌面优先、触控与摄像头隔空无缝双模的 3D 复古模拟硬件 Loop 音乐工作站  
> **视觉基准**: 风格 2 — 复古模拟硬件 / 胡桃木录音棚风（详见 [`docs/UI_DESIGN.md`](./docs/UI_DESIGN.md)）

---

## 1. 项目愿景与产品定位

**AIR LOOP** 是一款运行在现代浏览器中的 3D 实体感音乐创作与即兴表演工作站。它抛弃了千篇一律的“暗黑赛博蓝紫霓虹”Web 视觉套路，将一台由**润油美国胡桃木机身、拉丝黑色阳极氧化铝面板、模拟琥珀 VU 指针表盘、电木旋钮、黄铜拨杆与 6 根实体张力琴弦**构成的发烧级硬件搬进 WebGL 3D 空间。

用户在无需任何外接 MIDI 设备的情况下，即可像音乐制作人 / DJ 一样：
- **3 秒起势**：一键切换或组合多组绝不跑拍的鼓组（Drums）、贝斯（Bass）、和弦（Chords）预设律动基底；
- **隔空演奏与叠录**：右手在空中拨动 6 根物理张力琴弦实时演奏主旋律，并经由自动节拍量化（Auto-Quantize）录进 4 小节主循环中逐层叠加；
- **隔空 DJ 混音**：左手悬空上下控制主滤波频率与混响空间，握拳瞬时触发 Beat Drop 静音，松手瞬间炸回节拍；
- **零门槛双模兜底**：无摄像头、或需要精细微调时，鼠标与触控屏可直接点击/拨动/拖拽 3D 面板上的每一个实体控件，完整游玩全部功能。

---

## 2. 核心功能范围（v1.0 MVP 边界）

### 2.1 必做核心功能（In Scope）
1. **混合型 4 小节 Loop 引擎（64 步 / 16 分音符网格）**
   - **3 条预设基底轨**：`Track 1: DRUMS`、`Track 2: BASS`、`Track 3: CHORDS`，每轨支持开关（Mute/Active）及多组律动变体切换（Pattern A / B / C）。
   - **1 条实时演奏叠录轨**：`Track 4: LEAD STRINGS`（6 根实体张力琴弦），支持实时发声、开启 Overdub 叠录到 4 小节循环、**单步撤销（Undo）**与**清空（Clear）**。
   - **自动节拍量化（Auto-Quantize）**：录进循环的音符自动吸附到最近的 16 分音符拍点（可配置开关，默认开启），彻底避免隔空手势延迟导致的跑拍。
2. **纯前端实时合成音频引擎（Tone.js）**
   - 零外部音频采样依赖，打开即响，滤波器调制平滑无拉链噪声。
   - **3 套一键切换曲风包**：
     - `SYNTHWAVE`（温暖模拟锯齿贝斯 + 门控复古鼓 + 合成器宽声场和弦 + 明亮主音拨弦）
     - `LO-FI CHILL`（柔和饱和低通鼓 + 暖厚次低音 + 复古电钢和弦 + 温润木质弹拨音色）
     - `FUTURE BASS`（厚重 Punchy 鼓组 + 律动 Sub Bass + 宽阔 SuperSaw 律动和弦 + 清脆领奏音色）
   - **BPM 与调式控制**：实时调节 BPM（`70 – 150 BPM`），支持切换常用不易弹错的调式（五声音阶 `Pentatonic`、自然小调 `Minor`、多利亚调式 `Dorian`、自然大调 `Major`）与根音调性。
3. **主控 DJ 效果器链**
   - **Filter（主滤波器）**：支持低通/高通扫频（Frequency）与共振（Resonance）控制。
   - **Reverb / Space（混响空间）**：湿干比与空间衰减实时调节。
   - **Drive（模拟磁带过载/温暖饱和）**：赋予声音复古模拟硬件的温暖谐波质感。
   - **Beat Drop（瞬时静音）**：左手握拳或点击 Bypass 拨杆时瞬时切掉主律动，松开瞬间精准切回拍点。
4. **左右手分工隔空手势 + 鼠触无缝双模**
   - **左手（DJ 控台手）**：
     - 手掌垂直高度（Y 轴）→ 平滑映射至主滤波器 `FILTER FREQUENCY`（与可选混响联动）；
     - **握拳（Fist）** → 瞬时触发 `BEAT DROP / BYPASS` 静音（带滞回防抖，松掌即回弹）。
   - **右手（演奏 & 操控手）**：
     - 食指指尖划过或捏合（Pinch）拨动右侧声学槽内的 **6 根实体琴弦** 实时发声；
     - 移动至左侧 4 枚发光 Loop 轨道按钮或叠录拨杆上方并**捏合（Pinch）** → 隔空开关音轨 / 切换叠录状态。
   - **鼠标 / 触控双模**：
     - PC 端支持直接用鼠标划弦、点按按钮、上下拖拽旋钮与拨杆；
     - 平板 / 移动端自动降级为高响应触控工作站布局，完整操作全部音乐能力。
5. **3D 复古模拟胡桃木硬件舞台 + 摄像头反馈**
   - 1:1 围绕视觉基准图构建 3D 实体硬件模型、程序化 PBR 材质、实时摆动的双模拟 VU 指针表盘、实体振动琴弦及克制的琥珀色光学焦点光环。
   - 3D 空间实时投射克制的手部空间追踪指示器（光学准星环与深度投影），**严禁出现廉价蓝紫赛博线框**。
   - 右下角提供**可随时展开/收起的迷你摄像头监控小窗（CAM TRACKING）**，帮助用户确认双手处于识别视野内。
6. **整场混音录制与导出**
   - 基于 `Tone.Recorder` / Web Audio `MediaStreamDestination`，支持一键录制当前整场混音表演并自动导出下载 `.webm` 音频文件。

### 2.2 明确不做（v1.0 Out of Scope）
- 暂不做快捷键辅助控台（保持极简硬件交互与纯画面沉浸感）。
- 暂不做外部 `.mp3 / .wav` 采样文件上传或云端账号/工程同步。
- 暂不做多人联机协作或 DAW 级多轨钢琴卷帘编辑器。

---

## 3. 系统架构与数据流

本项目采用严格的**四层单向解耦架构**，确保“输入源（摄像头 / 鼠触）”、“音频时钟”、“3D 渲染循环”与“React UI”互不阻塞、独立可测。

```mermaid
flowchart LR
    subgraph InputLayer["1. 双模输入层 (src/vision + src/input)"]
        CAM["MediaPipe HandLandmarker\n(21 关节点 + EMA/OneEuro 滤波)"]
        PTR["Pointer / Touch Raycaster\n(3D 实体拾取 & 拖拽)"]
        BUS["Unified Input State\n(leftHand, rightHand, activeControl)"]
        CAM --> BUS
        PTR --> BUS
    end

    subgraph StateLayer["2. 核心状态层 (src/store)"]
        STORE["Workstation Store\n(tracks, patterns, fx, bpm, scale, recordState)"]
    end

    subgraph AudioLayer["3. 实时音频引擎 (src/audio)"]
        TONE["Tone.js Transport (4小节/64步)\n3 预设轨 + 量化叠录轨 + FX链"]
        METERS["双声道实时电平 Metering\n(Input / Output dB)"]
        REC["Mix Recorder (.webm 导出)"]
        TONE --> METERS
        TONE --> REC
    end

    subgraph VisualLayer["4. 表现层 (src/scene + src/components)"]
        THREE["Three.js 3D 复古硬件舞台\n(胡桃木机身 / VU表 / 琴弦 / 旋钮 / 光学环)"]
        HUD["极简录音棚 HUD\n(曲风/调式/BPM / 录音 / CAM小窗)"]
    end

    BUS --> STORE
    BUS --> THREE
    STORE --> TONE
    STORE --> HUD
    TONE --> THREE
    METERS --> THREE
    HUD --> STORE
```

### 架构关键设计原则
1. **高频信号不走 React State**：60fps 的手部坐标、琴弦物理振动振幅、VU 表盘指针实时摆角、滤波器平滑插值**绝不触发 React 重渲染**，全部通过共享的可变 Ref / 轻量订阅通道直连 Three.js 渲染循环与 Tone.js 参数节点。
2. **React 仅管理低频离散状态**：曲风切换、BPM 数值、调式选择、4 条轨道的开关/变体、叠录开关、摄像头启停与录音导出状态。
3. **音频与渲染帧预算分离**：
   - Three.js 主渲染循环目标 `60 FPS`（限制 `devicePixelRatio <= 2`，控制实时阴影贴图分辨率）；
   - MediaPipe 手部推理与视频帧同步节流在 `24 – 30 FPS`，并通过 One Euro Filter / EMA 在 60fps 渲染帧之间做平滑插值，兼顾跟手度与集显性能。

---

## 4. 模块划分与目录结构

```text
F:\air-loop-station\
├── README.md                                  # 项目简介与文档总入口
├── PROJECT.md                                 # 本文件：整体产品规格、技术架构与里程碑
├── AGENTS.md                                  # AI Agent 开发规范、代码红线与验收协议
├── docs/
│   ├── UI_DESIGN.md                           # 风格 2 工业级视觉与 3D 硬件 UI 设计规范
│   └── assets/
│       └── style2_vintage_analog_concept.jpg  # 已确认的视觉基准概念图
└── src/
    ├── audio/                                 # 音频引擎域（纯 TS，不依赖 React/Three）
    │   ├── AudioEngine.ts                     # Tone.js 初始化、主总线、Transport 与生命周期
    │   ├── presets.ts                         # Synthwave / Lo-Fi / Future Bass 音色与 Pattern 库
    │   ├── scales.ts                          # 音阶表与 6 根琴弦音高映射
    │   ├── OverdubLooper.ts                   # 64 步自动量化叠录轨、Undo 栈与清空
    │   └── MixRecorder.ts                     # 整场混音录制与 .webm 下载封装
    ├── vision/                                # 摄像头与手势识别域（纯 TS）
    │   ├── HandTracker.ts                     # MediaPipe HandLandmarker 加载与视频流推理
    │   ├── GestureClassifier.ts               # 左手高度/握拳 Drop、右手捏合/划弦状态机与防抖
    │   └── filters.ts                         # One Euro Filter / EMA 坐标平滑滤波器
    ├── input/                                 # 统一双模交互桥接层
    │   └── InputController.ts                 # 合并摄像头手势信号与鼠标/触控 3D 拾取事件
    ├── scene/                                 # Three.js 3D 舞台域（纯 TS）
    │   ├── StageEngine.ts                     # 场景、棚拍三点布光、相机视角与渲染循环
    │   ├── ProceduralMaterials.ts             # 程序化胡桃木纹、拉丝黑铝、丝印面板与黄铜 PBR 材质
    │   ├── HardwareModel.ts                   # 机身、旋钮、拨杆、发光按键与黄铜铭牌几何装配
    │   ├── VuMeterCanvas.ts                   # 双模拟 VU 表盘动态 Canvas 纹理与物理惯性指针
    │   ├── AcousticStrings.ts                 # 6 根实体张力琴弦物理阻尼振动与碰撞划弦检测
    │   └── SpatialReticles.ts                 # 琥珀光学聚焦光环与手部空间投影反馈
    ├── store/                                 # 状态管理与领域类型
    │   ├── types.ts                           # 完整 TypeScript 领域接口契约
    │   └── useWorkstationStore.ts             # 轻量外部订阅 Store（React + 引擎共用）
    ├── components/                            # React 录音棚极简 HUD 组件
    │   ├── TopControlBar.tsx                  # 曲风 / 调式 / BPM / 量化开关 / 导出录音条
    │   ├── CameraPipWidget.tsx                # 右下角可折叠 CAM TRACKING 迷你监控小窗
    │   ├── AudioUnlockOverlay.tsx             # 首次进入启动音频引擎的克制硬件启动遮罩
    │   └── GestureHintDrawer.tsx              # 可折叠手势图例与快捷键/玩法说明
    └── styles/                                # 设计令牌与全局样式
        ├── tokens.css                         # 复古模拟硬件色彩、字体与间距 CSS Variables
        └── global.css                         # 全局重置与极简磨砂硬件 UI 样式
```

---

## 5. 技术栈选型

| 层级 | 选型 | 选型理由 |
| :--- | :--- | :--- |
| 构建与框架 | `Vite 6` + `React 18` + `TypeScript 5` | 极速热更新、严格类型契约、清晰的状态与 UI 分层 |
| 3D 渲染引擎 | `Three.js`（原生命令式模块封装） | 对材质贴图、自定义振动几何体、实时 Canvas 纹理与帧预算拥有 100% 精细控制权 |
| 音频合成与时钟 | `Tone.js` | 高精度 Web Audio 调度时钟（Transport）、内置模拟合成器/滤波/混响与录音接口 |
| 视觉手势追踪 | `@mediapipe/tasks-vision` (`HandLandmarker`) | 浏览器端本地 WASM/WebGL 推理、免后端隐私安全、支持双手 21 关节点与左右手分类 |
| 图标与字体 | `lucide-react` + `IBM Plex Mono` / `Inter` | 复古专业音频设备级等宽丝印数字与清晰界面排版 |

---

## 6. 关键工程难点与缓解策略

1. **手部坐标抖动与误触发**
   - **对策**：位置追踪使用 One Euro Filter（慢速极稳、快速跟手）；握拳（Beat Drop）与捏合（Pinch）均采用**双阈值滞回（Hysteresis）+ 60–100ms 持续确认窗**，杜绝临界点反复闪烁。
2. **摄像头开启后 3D 渲染掉帧**
   - **对策**：MediaPipe 输入分辨率限制为 `640×360` 且按 `~25fps` 节流推理；Three.js 仅使用单个主阴影光源（PCFSoftShadowMap `1024×1024`）+ 程序化静态环境贴图（PMREM），避免昂贵的多层后处理 Bloom 管线，改用轻量加法混合光晕面片实现温暖琥珀光感。
3. **浏览器自动播放策略（Autoplay Policy）**
   - **对策**：进入页面直接展示完整可交互的 3D 硬件静物视角，首次点击任意 3D 拨杆/按键或极简“POWER ON”启动条时同步调用 `Tone.start()` 唤醒 AudioContext。
4. **摄像头被拒绝或无摄像头设备**
   - **对策**：优雅降级并给出克制的琥珀态提示，鼠标与触控屏无缝接管全部 3D 控件（划弦、旋钮拖拽、按键点击、拨杆切换），保证 100% 功能可用。

---

## 7. 迭代里程碑规划

- **Phase 1 — 工程初始化与设计令牌**：搭建 Vite + TS 工程，配置 `tokens.css` 与领域类型契约 `types.ts`。
- **Phase 2 — Tone.js 音频引擎闭环**：实现 3 套曲风包、4 小节 Transport 循环、64 步自动量化叠录（含 Undo/Clear）、DJ 滤波/混响/过载/Drop 效果链及 `.webm` 导出。
- **Phase 3 — 3D 复古胡桃木硬件舞台**：实现程序化 PBR 材质、机身建模、双模拟 VU 表、6 根阻尼振动琴弦、可交互旋钮/按键/拨杆以及鼠标触控双模拾取。
- **Phase 4 — MediaPipe 左右手隔空引擎集成**：接入 HandLandmarker、左右手分工状态机、光学准星环与右下角可开关 CAM TRACKING 监控小窗。
- **Phase 5 — HUD 精修、性能压测与验收**：完善顶栏控制与空/错/加载态处理，验证构建无错、60fps 流畅度、双模一致性与音画同步。
