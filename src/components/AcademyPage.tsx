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
    title: '入门第一曲 · 禅意手碟四指漫步',
    subtitle: '84 BPM · D Dorian · 慢速 4 拍，闭眼都能弹好听',
    presetId: 'builtin_rainy_rhodes',
    motionTip: '完全不用看屏幕瞄准！右手放在胸前，每拍用大拇指顺次轻触食指 → 中指 → 无名指 → 小指。',
    steps: [
      { beat: '第1拍', fingerLabel: '食指', hint: '低音区轻触' },
      { beat: '第2拍', fingerLabel: '中指', hint: '低音区轻触' },
      { beat: '第3拍', fingerLabel: '无名指', hint: '低音区轻触' },
      { beat: '第4拍', fingerLabel: '小指', hint: '余韵收束' },
    ],
  },
  {
    id: 'etude_2',
    title: '进阶合奏 · 双手指挥与高低八度对话',
    subtitle: '112 BPM · C 五声音阶 · 左手控编曲，右手弹旋律',
    presetId: 'builtin_midnight_tape',
    motionTip: '左手先比 2 指（鼓+贝斯）蓄势，第 3 拍张开 5 指全乐队爆发，右手同时抬高切到高音区轻挥琶音！',
    steps: [
      { beat: '第1拍', fingerLabel: '左 2 指', hint: '极简鼓+贝斯' },
      { beat: '第2拍', fingerLabel: '右食→无名', hint: '低音区点缀' },
      { beat: '第3拍', fingerLabel: '左 5 指全张', hint: '全乐队爆发' },
      { beat: '第4拍', fingerLabel: '右抬手横挥', hint: '高音华丽琶音' },
    ],
  },
  {
    id: 'etude_3',
    title: '氛围自由 · 电影感空灵玻璃钟琴',
    subtitle: '74 BPM · G Lydian · 超长混响零节奏压力',
    presetId: 'builtin_celestial_harp',
    motionTip: '忘记节拍器：右手随心用拇指轻触不同手指，偶尔张开手掌像抚过微风一样左右轻挥，左手握拳留白再张开。',
    steps: [
      { beat: '自由起音', fingerLabel: '右食指', hint: '低音铺底' },
      { beat: '抬手升华', fingerLabel: '右无名/小指', hint: '高音区闪烁' },
      { beat: '风铃滑音', fingerLabel: '张掌右挥', hint: '自动上行琶音' },
      { beat: '呼吸留白', fingerLabel: '左手轻握', hint: '短暂安静再绽放' },
    ],
  },
];

function PoseSvg({ kind }: { kind: 'layers' | 'fist' | 'fingerTap' | 'airStrum' }) {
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
          <text x="60" y="18" textAnchor="middle" fill="#ffd28a" fontSize="10" fontWeight="600" letterSpacing="1.2" fontFamily="'Barlow Condensed', sans-serif">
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
      {kind === 'fingerTap' && (
        <>
          {[28, 49, 71, 92].map((cx, idx) => (
            <g key={cx}>
              <circle
                cx={cx}
                cy={idx === 1 ? 30 : 38}
                r={idx === 1 ? 10 : 8}
                fill={idx === 1 ? 'rgba(255,216,144,0.34)' : 'rgba(240,165,69,0.14)'}
                stroke={idx === 1 ? '#ffe3a8' : 'rgba(200,163,102,0.55)'}
                strokeWidth="1.6"
              />
              <text
                x={cx}
                y={idx === 1 ? 33 : 41}
                textAnchor="middle"
                fill="#ffe3a8"
                fontSize="8.5"
                fontFamily="sans-serif"
              >
                {['食', '中', '无', '小'][idx]}
              </text>
            </g>
          ))}
          <path d="M49 62 Q49 48 49 41" stroke="#ffd28a" strokeWidth="2" strokeDasharray="3 2" />
          <circle cx="49" cy="64" r="5" fill="#f0a545" />
          <text x="72" y="67" fill="rgba(232,225,213,0.68)" fontSize="8" fontFamily="sans-serif">
            拇指轻触即响
          </text>
        </>
      )}
      {kind === 'airStrum' && (
        <>
          <path d="M18 52 Q60 20 102 42" fill="none" stroke="#f0a545" strokeWidth="2.2" strokeDasharray="4 3" />
          <path d="M97 37 L103 42 L96 46" fill="none" stroke="#ffd28a" strokeWidth="1.8" />
          {[28, 46, 64, 82].map((x, idx) => (
            <circle
              key={x}
              cx={x}
              cy={47 - idx * 6}
              r={4 + idx * 0.7}
              fill="rgba(255,220,152,0.32)"
              stroke="#ffd28a"
              strokeWidth="1.4"
            />
          ))}
          <text x="60" y="72" textAnchor="middle" fill="rgba(232,225,213,0.74)" fontSize="9.5" fontWeight="600" letterSpacing="1" fontFamily="'Barlow Condensed', sans-serif">
            OPEN PALM WAVE → ARP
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
      title: '点亮模拟工作站，感受默认「空灵手碟」',
      done: poweredOn,
      desc: '工作站内置 6 轨立体声伴奏与 6 种专为隔空手势精挑的艺术乐器（默认空灵手碟 Handpan），打开即刻进入温暖模拟录音棚。',
      actionLabel: poweredOn ? '已启动 · 去舞台' : '立即点亮硬件',
      onAction: () => {
        void controller.ensureAudioUnlocked(true);
        controller.setActivePage('stage');
      },
    },
    {
      num: '02',
      title: '开启摄像头，体验零瞄准「双手合奏家」',
      done: cameraStatus === 'active',
      desc: '完全不需要在空中瞄准任何小按钮或细琴弦！系统自动识别真实左右手，抬起双手即可像音乐家一样自然演奏。',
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
      title: '右手四指轻触弹旋律 + 横挥出华丽琶音',
      done: overdubNoteCount > 0,
      desc: '用右手大拇指分别轻触食/中/无名/小指，直接弹出和谐调式音符；手掌抬高切到高音区、张掌左右一挥即可带出流光琶音！',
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
      desc: '鼠标轻点底栏 OVERDUB，用右手四指弹一段即兴旋律自动循环；再点击右上角 REC 即可录制整场双手合奏并导出音频！',
      actionLabel: '前往曲库与磁带库',
      onAction: () => controller.setActivePage('vault'),
    },
  ];

  const completedCount = lessons.filter((l) => l.done).length;

  return (
    <div className="studio-page-content">
      <div className="page-header-row">
        <div>
          <span className="page-eyebrow">DUAL-HAND ENSEMBLE ACADEMY</span>
          <h1 className="page-title">双手合奏手势学院</h1>
          <p className="page-subtitle">
            彻底告别悬空瞄准！左手 1–5 指指挥乐队、右手四指即兴弹奏，3 分钟享受纯粹的隔空音乐艺术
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
          <h2 className="rack-title">4 NATURAL MUSICAL GESTURES（零瞄准左右手明确分工）</h2>
          <span className="rack-meta-badge">低频开关交给鼠标 · 手势专注音乐表达</span>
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
            <PoseSvg kind="fingerTap" />
            <div className="pose-card-head">
              <span className="air-hud-tag">R 右手</span>
              <strong>拇指触四指 → 空气五指弹奏</strong>
            </div>
            <p>拇指轻触食/中/无名/小指直接奏响 4 个黄金音符，抬高右手秒切高音区，轻松演奏 8 音旋律。</p>
          </article>

          <article className="pose-card">
            <PoseSvg kind="airStrum" />
            <div className="pose-card-head">
              <span className="air-hud-tag">R 右手</span>
              <strong>张掌左右轻挥 → 华丽流光琶音</strong>
            </div>
            <p>自然张开右手掌向左右轻挥，自动扫出一串丝滑的竖琴/手碟级联琶音，3D 铜弦同步共鸣发光。</p>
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
            <h2 className="rack-title">GUIDED FINGER ETUDES（零乐理指法跟弹）</h2>
            <span className="rack-meta-badge">动动手指就能出旋律</span>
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
