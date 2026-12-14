import { X } from 'lucide-react';

interface GestureHintDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function GestureHintDrawer({ open, onClose }: GestureHintDrawerProps) {
  if (!open) return null;

  return (
    <aside className="guide-drawer" role="dialog" aria-label="双手合奏家手势与快捷键指南">
      <div className="guide-header">
        <span className="guide-title">AIR LOOP · 演奏与快捷指令指南</span>
        <button
          type="button"
          className="cam-icon-btn"
          aria-label="关闭操作指南"
          onClick={onClose}
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      <section className="guide-section">
        <h3>KEYBOARD PLAY · 桌面键盘 8 音直弹与快捷键</h3>
        <div className="kbd-grid">
          <div className="kbd-item">
            <span>演奏 8 音和谐音阶</span>
            <kbd className="kbd-key">A–K</kbd>
          </div>
          <div className="kbd-item">
            <span>播放 / 暂停</span>
            <kbd className="kbd-key">SPACE</kbd>
          </div>
          <div className="kbd-item">
            <span>开关 1–6 号音轨</span>
            <kbd className="kbd-key">1–6</kbd>
          </div>
          <div className="kbd-item">
            <span>切 Pattern A/B/C</span>
            <kbd className="kbd-key">⇧+1–5</kbd>
          </div>
          <div className="kbd-item">
            <span>按住瞬时 Beat Drop</span>
            <kbd className="kbd-key">HOLD B</kbd>
          </div>
          <div className="kbd-item">
            <span>开启 / 停止叠录</span>
            <kbd className="kbd-key">O</kbd>
          </div>
          <div className="kbd-item">
            <span>Tap Tempo 测速</span>
            <kbd className="kbd-key">T</kbd>
          </div>
          <div className="kbd-item">
            <span>撤销上一段叠录</span>
            <kbd className="kbd-key">Z</kbd>
          </div>
          <div className="kbd-item">
            <span>音轨独奏 Solo</span>
            <kbd className="kbd-key">ALT+点</kbd>
          </div>
          <div className="kbd-item">
            <span>开关摄像头追踪</span>
            <kbd className="kbd-key">C</kbd>
          </div>
        </div>
      </section>

      <section className="guide-section">
        <h3>LEFT HAND · 左手乐队指挥 &amp; 空间氛围</h3>
        <ul className="guide-list">
          <li>
            <strong>伸出 1–5 根手指</strong>：实时增减伴奏层次——<strong>1 指鼓组 → 2 指+贝斯 → 3 指+和弦 → 4 指+琶音 → 5 指全乐队爆发</strong>；放下左手时伴奏保持当前编曲。
          </li>
          <li>
            <strong>握拳（0 指）</strong>：触发瞬时 <strong>BEAT DROP</strong> 蓄力留白，张掌瞬间全乐队炸回。
          </li>
          <li>
            <strong>手掌上下微抬</strong>：温和塑形空间明暗与混响（始终保留温暖中频）。
          </li>
        </ul>
      </section>

      <section className="guide-section">
        <h3>RIGHT HAND · 右手五指空气乐器（零瞄准）</h3>
        <ul className="guide-list">
          <li>
            <strong>大拇指轻触食 / 中 / 无名 / 小指</strong>：直接奏响当前调式 4 个黄金音符；<strong>抬高手掌自动切高音区</strong>，轻松覆盖 8 音。
          </li>
          <li>
            <strong>张掌左右轻挥</strong>：触发华丽<strong>自动琶音扫弦</strong>（右挥上行、左挥下行），3D 铜弦同步共鸣发光。
          </li>
        </ul>
      </section>
    </aside>
  );
}
