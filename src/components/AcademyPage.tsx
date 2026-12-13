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
  steps: { beat: string; stringNum: number; hint: string }[];
}

const PRACTICE_ETUDES: PracticeEtude[] = [
  {
    id: 'etude_1',
    title: '入门第一曲 · 雨夜咖啡厅上行琶音',
    subtitle: '84 BPM · D Dorian · 慢速 4 拍，极易上手',
    presetId: 'builtin_rainy_rhodes',
    motionTip: '右手像拂过水面一样，每拍轻轻从左往右划过 1 根弦，完全不用怕弹错音。',
    steps: [
      { beat: '第1拍', stringNum: 2, hint: '轻拨弦 2' },
      { beat: '第2拍', stringNum: 4, hint: '轻拨弦 4' },
      { beat: '第3拍', stringNum: 5, hint: '轻拨弦 5' },
      { beat: '第4拍', stringNum: 3, hint: '回落弦 3' },
    ],
  },
  {
    id: 'etude_2',
    title: '进阶律动 · 午夜公路波浪扫弦',
    subtitle: '112 BPM · C 五声音阶 · 经典复古合成器',
    presetId: 'builtin_midnight_tape',
    motionTip: '第 1 拍从弦 1 一口气扫到弦 6，第 3 拍再反向轻拨高音弦，同时左手微微上下拉动滤波。',
    steps: [
      { beat: '第1拍', stringNum: 1, hint: '弦 1→3 顺扫' },
      { beat: '第2拍', stringNum: 4, hint: '弦 4→6 顺扫' },
      { beat: '第3拍', stringNum: 5, hint: '高音弦 5 点缀' },
      { beat: '第4拍', stringNum: 3, hint: '左手压低滤波' },
    ],
  },
  {
    id: 'etude_3',
    title: '氛围自由 · 电影感星尘竖琴',
    subtitle: '74 BPM · G Lydian · 长混响零节奏压力',
    presetId: 'builtin_celestial_harp',
    motionTip: '不看节拍，双手配合：左手缓慢抬高打开空间感，右手随心在 6 根弦间缓慢漂移划动。',
    steps: [
      { beat: '自由起音', stringNum: 1, hint: '弦 1 低音铺底' },
      { beat: '渐强上行', stringNum: 3, hint: '弦 3→5 慢划' },
      { beat: '空灵高音', stringNum: 6, hint: '弦 6 闪烁延音' },
      { beat: '收束余韵', stringNum: 4, hint: '左手轻握短暂留白' },
    ],
  },
];

function PoseSvg({ kind }: { kind: 'filter' | 'fist' | 'strum' | 'pinch' }) {
  return (
    <svg viewBox="0 0 120 84" className="pose-svg" aria-hidden="true">
      <rect x="1" y="1" width="118" height="82" rx="6" fill="#0f1114" stroke="rgba(200,163,102,0.22)" />
      {kind === 'filter' && (
        <>
          <line x1="26" y1="16" x2="26" y2="68" stroke="rgba(240,165,69,0.45)" strokeWidth="1.5" strokeDasharray="3 3" />
          <path d="M26 18 L22 24 M26 18 L30 24 M26 66 L22 60 M26 66 L30 60" stroke="#ffd28a" strokeWidth="1.6" fill="none" />
          <rect x="48" y="34" width="44" height="14" rx="7" fill="rgba(240,165,69,0.16)" stroke="#f0a545" strokeWidth="1.6" />
          <line x1="56" y1="34" x2="56" y2="21" stroke="#ffd28a" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="65" y1="34" x2="65" y2="17" stroke="#ffd28a" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="74" y1="34" x2="74" y2="19" stroke="#ffd28a" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="83" y1="34" x2="83" y2="23" stroke="#ffd28a" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="70" cy="41" r="3" fill="#ffd28a" />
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
      {kind === 'strum' && (
        <>
          {[32, 44, 56, 68, 80, 92].map((x, idx) => (
            <line
              key={x}
              x1={x}
              y1="14"
              x2={x}
              y2="70"
              stroke={idx === 2 || idx === 3 ? '#ffd28a' : 'rgba(200,163,102,0.38)'}
              strokeWidth={idx === 2 || idx === 3 ? '2' : '1.2'}
            />
          ))}
          <path d="M22 44 Q60 32 98 44" fill="none" stroke="#f0a545" strokeWidth="2" strokeDasharray="4 3" />
          <path d="M94 40 L99 44 L93 48" fill="none" stroke="#ffd28a" strokeWidth="1.8" />
          <circle cx="62" cy="39" r="5" fill="rgba(255,210,138,0.35)" stroke="#ffd28a" strokeWidth="1.6" />
        </>
      )}
      {kind === 'pinch' && (
        <>
          <rect x="44" y="48" width="32" height="20" rx="4" fill="rgba(240,165,69,0.22)" stroke="#f0a545" strokeWidth="1.6" />
          <circle cx="60" cy="38" r="11" fill="none" stroke="#ffd28a" strokeWidth="1.4" strokeDasharray="3 3" />
          <path d="M36 22 Q48 26 57 36" fill="none" stroke="#ffd28a" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M84 22 Q72 26 63 36" fill="none" stroke="#ffd28a" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="60" cy="38" r="3.5" fill="#fff0cb" />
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
      title: '点亮模拟工作站，熟悉 4 轨循环',
      done: poweredOn,
      desc: '音频引擎启动后会以 4 小节为一个循环持续律动。左下方 1–4 号按键分别对应鼓组（DRUMS）、贝斯（BASS）、和弦（CHORDS）与你的主音轨（LEAD）。',
      actionLabel: poweredOn ? '已启动 · 去舞台' : '立即点亮硬件',
      onAction: () => {
        void controller.ensureAudioUnlocked(true);
        controller.setActivePage('stage');
      },
    },
    {
      num: '02',
      title: '开启摄像头，把手放进右下角虚线框',
      done: cameraStatus === 'active',
      desc: '点击开启摄像头后，右下角小窗内会出现虚线“舒适区”。把手自然举在胸前、保持在虚线框内即可覆盖整台机器；单手在中右侧即可直接弹弦！',
      actionLabel: cameraStatus === 'active' ? '已开启 · 去校准微调' : '开启摄像头追踪',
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
      title: '右手左右划弦，零门槛弹出旋律',
      done: overdubNoteCount > 0,
      desc: '所有调式都锁定为和谐音阶（默认 C 五声音阶），绝不会弹错音！右手食指在右侧 6 根铜弦上轻轻左右划过即可扫弦，也可以用鼠标按住划过。',
      actionLabel: '载入慢速伴奏并试弹',
      onAction: () => void handleStartPractice(PRACTICE_ETUDES[0], false),
    },
    {
      num: '04',
      title: '左手 DJ 滤波扫频 + 握拳 Beat Drop',
      done: poweredOn && cameraStatus === 'active',
      desc: '举起左手放在画面左侧：上下缓慢移动像拉推子一样控制 FILTER 滤波明暗；握紧拳头 1–2 秒切掉伴奏，重拍第一拍瞬间松开手掌即可制造燃爆现场的 Drop！',
      actionLabel: '前往舞台练习左手 FX',
      onAction: () => controller.setActivePage('stage'),
    },
    {
      num: '05',
      title: '开启量化叠录并导出你的第一盘磁带',
      done: recordedTakes.length > 0,
      desc: '保持顶栏 Q 1/16（自动量化）开启，打开 OVERDUB 拨杆弹一段旋律，它会自动吸附拍点循环播放；满意后点右上角 REC MIX 录制并下载 .webm 音频！',
      actionLabel: '前往磁带库查看作品',
      onAction: () => controller.setActivePage('vault'),
    },
  ];

  const completedCount = lessons.filter((l) => l.done).length;

  return (
    <div className="studio-page-content">
      <div className="page-header-row">
        <div>
          <span className="page-eyebrow">BEGINNER PERFORMANCE GUIDE</span>
          <h1 className="page-title">隔空手势演奏学院</h1>
          <p className="page-subtitle">
            零乐理基础 3 分钟上手：掌握 4 个核心手势、5 步实战打卡与 3 首精选跟弹弦号谱例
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
            <span>去手势实验室实测</span>
          </button>
        </div>
      </div>

      {/* 4 Core Hand-Gesture Visual Cards */}
      <section className="rack-card">
        <div className="rack-card-header">
          <h2 className="rack-title">4 CORE AIR GESTURES（一图看懂左右手分工）</h2>
          <span className="rack-meta-badge">单手在中右侧也可独立弹弦与切轨</span>
        </div>

        <div className="pose-grid">
          <article className="pose-card">
            <PoseSvg kind="filter" />
            <div className="pose-card-head">
              <span className="air-hud-tag">L 左手</span>
              <strong>张掌上下移 → 主滤波 FILTER</strong>
            </div>
            <p>抬高手掌让声音清亮通透，压低手掌让节拍变闷厚温暖，同时联动空间混响。</p>
          </article>

          <article className="pose-card">
            <PoseSvg kind="fist" />
            <div className="pose-card-head">
              <span className="air-hud-tag">L 左手</span>
              <strong>握拳保持 → 瞬时 BEAT DROP</strong>
            </div>
            <p>握紧左拳瞬间静音鼓/贝斯/和弦（保留琴弦独奏），松掌瞬间精准炸回节拍。</p>
          </article>

          <article className="pose-card">
            <PoseSvg kind="strum" />
            <div className="pose-card-head">
              <span className="air-hud-tag">R 右手</span>
              <strong>食指左右划 → 拨动 6 根铜弦</strong>
            </div>
            <p>食指水平划过右侧声学琴槽即连续扫弦，移动越快力度越强，可随时叠录进循环。</p>
          </article>

          <article className="pose-card">
            <PoseSvg kind="pinch" />
            <div className="pose-card-head">
              <span className="air-hud-tag">R 右手</span>
              <strong>拇指+食指捏合 → 隔空切轨</strong>
            </div>
            <p>准星靠近 1–4 号 Loop 按键、POWER 或 OVERDUB 拨杆时自动磁吸，轻捏即开关。</p>
          </article>
        </div>
      </section>

      <div className="studio-grid-2col">
        {/* Left: 5-Step Guided Beginner Walkthrough */}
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

        {/* Right: 3 Zero-Theory Visual String-Number Etudes */}
        <section className="rack-card">
          <div className="rack-card-header">
            <h2 className="rack-title">GUIDED MELODY TABS（零乐理跟弹谱例）</h2>
            <span className="rack-meta-badge">看弦号就能弹好听</span>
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
                      <strong className="etude-string-num">弦 {st.stringNum}</strong>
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
                    <span>去舞台跟弹</span>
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
