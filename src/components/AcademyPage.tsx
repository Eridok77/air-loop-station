import { ArrowRight, Camera, CheckCircle2, Music2, Play, Sparkles } from 'lucide-react';
import { BUILTIN_SESSION_PRESETS } from '../audio/sessionSnapshots';
import { InputController } from '../input/InputController';
import { SavedSessionPreset } from '../store/types';
import { useWorkstationStore } from '../store/useWorkstationStore';

interface AcademyPageProps {
  controller: InputController;
}

interface PracticeEtude {
  id: string;
  title: string;
  subtitle: string;
  presetId: string;
  motionTip: string;
  steps: { beat: string; fingerLabel: string; hint: string }[];
}

const PRACTICE_ETUDES: PracticeEtude[] = [
  {
    id: 'etude_1',
    title: '入门第一曲 · 禅意手碟升降滑音',
    subtitle: '84 BPM · D Dorian · 完全不捏指，抬手就能流淌旋律',
    presetId: 'builtin_rainy_rhodes',
    motionTip: '放松张开右手掌，像托着气球一样缓慢从胸口抬高到眉间再落回，系统自动对齐节拍弹出禅意手碟旋律！',
    steps: [
      { beat: '第1拍', fingerLabel: '右掌低位', hint: '温暖根音起音' },
      { beat: '第2拍', fingerLabel: '缓缓上抬', hint: '中音区舒缓漫步' },
      { beat: '第3拍', fingerLabel: '抬至高位', hint: '清亮高音绽放' },
      { beat: '第4拍', fingerLabel: '轻握右拳', hint: '余韵呼吸留白' },
    ],
  },
  {
    id: 'etude_2',
    title: '进阶合奏 · 左手乐队指挥 × 右手流光琶音',
    subtitle: '112 BPM · C 五声音阶 · 左手控编曲，右手左右控疏密',
    presetId: 'builtin_midnight_tape',
    motionTip: '左手先比 2 指（鼓+贝斯），右手放在中间偏左舒缓弹奏；第 3 拍左手张开 5 指爆发，右手顺势向右移出华丽 1/16 流光琶音！',
    steps: [
      { beat: '第1拍', fingerLabel: '左 2 指', hint: '极简鼓+贝斯' },
      { beat: '第2拍', fingerLabel: '右掌居中', hint: '1/8 流畅旋律' },
      { beat: '第3拍', fingerLabel: '左 5 指全张', hint: '全乐队满编' },
      { beat: '第4拍', fingerLabel: '右掌右移抬高', hint: '1/16 高音琶音' },
    ],
  },
  {
    id: 'etude_3',
    title: '桌面键盘 / 打击垫即兴 · 8 键手碟演奏',
    subtitle: '74 BPM · G Lydian · 无需摄像头，鼠标或 A–K 键一样丝滑',
    presetId: 'builtin_celestial_harp',
    motionTip: '直接点击 3D 右侧 8 枚发光打击垫（或按键盘 A S D F G H J K），按住 B 键感受瞬时 Beat Drop！',
    steps: [
      { beat: '第1拍', fingerLabel: 'PAD 1 / A', hint: '低音铺底' },
      { beat: '第2拍', fingerLabel: 'PAD 3 / D', hint: '三度上行' },
      { beat: '第3拍', fingerLabel: 'PAD 5 / G', hint: '五度开阔' },
      { beat: '第4拍', fingerLabel: 'PAD 8 / K', hint: '高音星尘收尾' },
    ],
  },
];

function PoseSvg({ kind }: { kind: 'layers' | 'fist' | 'airRibbon' | 'airDensity' }) {
  return (
    <svg viewBox="0 0 120 84" className="pose-svg" aria-hidden="true">
      <rect x="1" y="1" width="118" height="82" rx="6" fill="#0f1114" stroke="rgba(200,163,102,0.22)" />
      {kind === 'layers' && (
        <>
          {[1, 2, 3, 4, 5].map((n, idx) => (
            <rect
              key={n}
              x={18 + idx * 17}
              y={56 - idx * 8}
              width="11"
              height={14 + idx * 8}
              rx="3"
              fill={idx < 4 ? 'rgba(240,165,69,0.25)' : 'rgba(255,216,144,0.72)'}
              stroke="#f0a545"
              strokeWidth="1.4"
            />
          ))}
          <text
            x="60"
            y="18"
            textAnchor="middle"
            fill="#ffd28a"
            fontSize="10"
            fontWeight="600"
            letterSpacing="1.2"
            fontFamily="'Barlow Condensed', sans-serif"
          >
            1F → 5F ENSEMBLE
          </text>
        </>
      )}
      {kind === 'fist' && (
        <>
          <circle cx="60" cy="42" r="26" fill="none" stroke="rgba(214,69,58,0.45)" strokeWidth="1.5" strokeDasharray="4 4" />
          <rect x="42" y="28" width="36" height="28" rx="11" fill="rgba(214,69,58,0.2)" stroke="#ff8b80" strokeWidth="1.8" />
          <path d="M46 39 H74 M52 29 V39 M60 29 V39 M68 29 V39" stroke="#ffb8b1" strokeWidth="1.5" />
          <circle cx="60" cy="48" r="3" fill="#ff8b80" />
        </>
      )}
      {kind === 'airRibbon' && (
        <>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <rect
              key={i}
              x={22}
              y={64 - i * 7}
              width={i === 5 ? 34 : 22}
              height="4.5"
              rx="1.5"
              fill={i === 5 ? '#ffd28a' : 'rgba(240,165,69,0.28)'}
            />
          ))}
          <path d="M76 62 V20" stroke="#f0a545" strokeWidth="1.8" strokeDasharray="3 2" />
          <path d="M71 25 L76 18 L81 25" fill="none" stroke="#ffd28a" strokeWidth="1.8" />
          <circle cx="76" cy="31" r="7" fill="rgba(255,216,144,0.28)" stroke="#ffd28a" strokeWidth="1.6" />
          <text
            x="96"
            y="45"
            textAnchor="middle"
            fill="#ffd28a"
            fontSize="9"
            fontWeight="600"
            fontFamily="'Barlow Condensed', sans-serif"
          >
            8 PADS
          </text>
        </>
      )}
      {kind === 'airDensity' && (
        <>
          <path d="M18 44 H102" stroke="rgba(232,225,213,0.28)" strokeWidth="1.4" />
          <circle cx="28" cy="44" r="5" fill="rgba(240,165,69,0.35)" stroke="#f0a545" strokeWidth="1.4" />
          {[52, 62].map((x) => (
            <circle key={x} cx={x} cy="44" r="4" fill="rgba(240,165,69,0.55)" stroke="#ffd28a" strokeWidth="1.2" />
          ))}
          {[78, 85, 92, 99].map((x) => (
            <circle key={x} cx={x} cy="44" r="3.2" fill="#ffd28a" />
          ))}
          <text
            x="60"
            y="22"
            textAnchor="middle"
            fill="#ffd28a"
            fontSize="9.5"
            fontWeight="600"
            letterSpacing="1"
            fontFamily="'Barlow Condensed', sans-serif"
          >
            SLOW → FLOW → ARP
          </text>
          <text
            x="60"
            y="68"
            textAnchor="middle"
            fill="rgba(232,225,213,0.68)"
            fontSize="8.5"
            fontFamily="'Noto Sans SC', sans-serif"
          >
            左右轻移控疏密 · 握拳即停
          </text>
        </>
      )}
    </svg>
  );
}

export function AcademyPage({ controller }: AcademyPageProps) {
  const poweredOn = useWorkstationStore((s) => s.poweredOn);
  const cameraStatus = useWorkstationStore((s) => s.cameraStatus);
  const overdubNoteCount = useWorkstationStore((s) => s.overdubNoteCount);
  const recordedTakes = useWorkstationStore((s) => s.recordedTakes);
  const isOverdubbing = useWorkstationStore((s) => s.isOverdubbing);

  const findPreset = (id: string): SavedSessionPreset =>
    BUILTIN_SESSION_PRESETS.find((p) => p.id === id) ?? BUILTIN_SESSION_PRESETS[0];

  const handleStartPractice = async (etude: PracticeEtude, withDemo: boolean) => {
    const preset = findPreset(etude.presetId);
    await controller.applySessionPreset(preset, withDemo);
    if (!withDemo && !isOverdubbing) {
      await controller.toggleOverdub();
    }
    controller.setActivePage('stage');
  };

  const lessons = [
    {
      num: '01',
      title: '点亮模拟工作站，敲击右侧 8 枚复古打击垫',
      done: poweredOn,
      desc: '工作站内置 6 轨立体声伴奏、6 种精选艺术乐器（默认空灵手碟）与 8 枚琥珀背光打击垫，鼠标滑点或按 A–K 键即可演奏。',
      actionLabel: poweredOn ? '已启动 · 去舞台' : '立即点亮硬件',
      onAction: () => {
        void controller.ensureAudioUnlocked(true);
        controller.setActivePage('stage');
      },
    },
    {
      num: '02',
      title: '开启摄像头，体验零捏指「空气音带」',
      done: cameraStatus === 'active',
      desc: '完全不需要捏手指或瞄准细弦！自然举起放松的双手，像特雷门琴和乐队指挥一样轻松隔空演奏。',
      actionLabel: cameraStatus === 'active' ? '已开启 · 去调试手感' : '开启摄像头追踪',
      onAction: () => {
        if (cameraStatus === 'active') {
          controller.setActivePage('gesture');
        } else {
          void controller.toggleCamera();
        }
      },
    },
    {
      num: '03',
      title: '右手张掌上下选音 + 左右控疏密，轻握即停',
      done: overdubNoteCount > 0,
      desc: '自然张开右手掌，上下轻移选择 8 个和谐音高、左右轻移在「舒缓长音 / 流畅旋律 / 流光琶音」间切换，握拳瞬间静音！',
      actionLabel: '载入慢速手碟练习曲',
      onAction: () => void handleStartPractice(PRACTICE_ETUDES[0], false),
    },
    {
      num: '04',
      title: '左手伸出 1–5 指指挥乐队层次 + 握拳 Drop',
      done: poweredOn && cameraStatus === 'active',
      desc: '左手比 1 指只留极简鼓点，逐根伸开到 5 指依次唤醒贝斯、和弦、立体声琶音与打击乐；握拳瞬间留白，松手张掌瞬间燃爆全场！',
      actionLabel: '前往舞台指挥乐队',
      onAction: () => controller.setActivePage('stage'),
    },
    {
      num: '05',
      title: '开启叠录并录制你的专属模拟磁带',
      done: recordedTakes.length > 0,
      desc: '点击底栏 OVERDUB（或按 O 键）把即兴旋律自动量化进 4 小节循环；点击右上角 REC MIX 即可录制整场演出并导出音频！',
      actionLabel: '前往曲库与磁带库',
      onAction: () => controller.setActivePage('vault'),
    },
  ];

  const completedCount = lessons.filter((l) => l.done).length;

  return (
    <div className="studio-page-content">
      <div className="page-header-row">
        <div>
          <span className="page-eyebrow">ZERO-PINCH AIR RIBBON ACADEMY</span>
          <h1 className="page-title">双手合奏手势学院</h1>
          <p className="page-subtitle">
            彻底告别捏手指与瞄准细弦！左手 1–5 指指挥乐队，右手自然张掌上下轻移即刻流淌和谐旋律
          </p>
        </div>

        <div className="page-header-actions">
          <span className="rack-meta-badge">已完成 {completedCount} / 5 关</span>
          <button
            type="button"
            className="hud-btn primary"
            onClick={() => controller.setActivePage('gesture')}
          >
            <Camera size={13} aria-hidden="true" />
            <span>去手势调试室实测</span>
          </button>
        </div>
      </div>

      <section className="rack-card">
        <div className="rack-card-header">
          <h2 className="rack-title">4 EFFORTLESS MUSICAL GESTURES（零捏指、零瞄准）</h2>
          <span className="rack-meta-badge">放松手掌即可自然演奏</span>
        </div>

        <div className="pose-grid">
          <article className="pose-card">
            <PoseSvg kind="layers" />
            <div className="pose-card-head">
              <span className="air-hud-tag">L 左手</span>
              <strong>伸出 1–5 指 → 指挥乐队层次</strong>
            </div>
            <p>1指鼓 → 2指+贝斯 → 3指+和弦 → 4指+琶音 → 5指全乐队爆发，抬高/放低温和调节空间亮度。</p>
          </article>

          <article className="pose-card">
            <PoseSvg kind="fist" />
            <div className="pose-card-head">
              <span className="air-hud-tag">L 左手</span>
              <strong>握拳蓄力 → 瞬时 BEAT DROP</strong>
            </div>
            <p>握紧左拳瞬间切掉伴奏留出独奏呼吸感，重拍瞬间张开手掌全乐队炸回高潮。</p>
          </article>

          <article className="pose-card">
            <PoseSvg kind="airRibbon" />
            <div className="pose-card-head">
              <span className="air-hud-tag">R 右手</span>
              <strong>张掌上下轻移 → 8 音自动量化旋律</strong>
            </div>
            <p>无需捏任何手指！张开右手掌从下往上轻移，直接对应 3D 右侧 8 枚和谐打击垫，自动卡拍发声。</p>
          </article>

          <article className="pose-card">
            <PoseSvg kind="airDensity" />
            <div className="pose-card-head">
              <span className="air-hud-tag">R 右手</span>
              <strong>左右控疏密 · 轻握即停</strong>
            </div>
            <p>手掌偏左=舒缓长音、居中=流畅旋律、偏右=华丽 1/16 流光琶音；轻握拳或放手瞬间安静休止。</p>
          </article>
        </div>
      </section>

      <div className="studio-grid-2col">
        <section className="rack-card">
          <div className="rack-card-header">
            <h2 className="rack-title">5-STEP BEGINNER COURSE（新手五关实战）</h2>
            <span className="rack-meta-badge">实时自动打卡</span>
          </div>

          <div className="lesson-list">
            {lessons.map((item) => (
              <div key={item.num} className={`lesson-card ${item.done ? 'done' : ''}`}>
                <div className="lesson-num">
                  {item.done ? <CheckCircle2 size={16} aria-hidden="true" /> : item.num}
                </div>
                <div className="lesson-body">
                  <strong>{item.title}</strong>
                  <p>{item.desc}</p>
                </div>
                <button type="button" className="hud-btn" onClick={item.onAction}>
                  <span>{item.actionLabel}</span>
                  <ArrowRight size={12} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="rack-card">
          <div className="rack-card-header">
            <h2 className="rack-title">GUIDED PERFORMANCE ETUDES（零门槛实战谱例）</h2>
            <span className="rack-meta-badge">抬手就能出旋律</span>
          </div>

          <div className="etude-list">
            {PRACTICE_ETUDES.map((etude) => (
              <article key={etude.id} className="etude-card">
                <div className="etude-top">
                  <div>
                    <h3 className="etude-title">{etude.title}</h3>
                    <span className="etude-sub">{etude.subtitle}</span>
                  </div>
                  <Music2 size={15} className="etude-icon" aria-hidden="true" />
                </div>

                <div className="etude-tab-strip">
                  {etude.steps.map((st, idx) => (
                    <div key={idx} className="etude-step-box">
                      <span className="etude-beat">{st.beat}</span>
                      <strong className="etude-string-num">{st.fingerLabel}</strong>
                      <span className="etude-hint">{st.hint}</span>
                    </div>
                  ))}
                </div>

                <p className="etude-tip">
                  <Sparkles size={12} aria-hidden="true" />
                  <span>{etude.motionTip}</span>
                </p>

                <div className="preset-card-actions">
                  <button
                    type="button"
                    className="hud-btn primary"
                    onClick={() => void handleStartPractice(etude, false)}
                  >
                    <Play size={12} aria-hidden="true" />
                    <span>去舞台合奏</span>
                  </button>
                  <button
                    type="button"
                    className="hud-btn ghost"
                    onClick={() => void handleStartPractice(etude, true)}
                  >
                    <span>先听示范旋律</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
