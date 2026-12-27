import { X } from 'lucide-react';

interface GestureHintDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function GestureHintDrawer({ open, onClose }: GestureHintDrawerProps) {
  if (!open) return null;

  return (
    <aside className="guide-drawer" role="dialog" aria-label="双手合奏手势与快捷键指南">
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
        <h3>KEYBOARD PLAY · 桌面键盘 8 键直弹与快捷键</h3>
        <div className="kbd-grid">
          <div className="kbd-item">
            <span>敲击 8 枚和谐打击垫</span>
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
            <span>切 ARP / GLIDE 模式</span>
            <kbd className="kbd-key">M</kbd>
          </div>
          <div className="kbd-item">
            <span>开关摄像头追踪</span>
            <kbd className="kbd-key">C</kbd>
          </div>
        </div>
      </section>

      <section className="guide-section">
        <h3>RIGHT HAND · 无捏指空气音带（特雷门式自动量化）</h3>
        <ul className="guide-list">
          <li>
            <strong>自然张开手掌 + 上下轻移</strong>：完全无需捏手指！手掌高度平滑映射右侧 <strong>8 枚和谐打击垫（低音 → 高音）</strong>，随节拍自动流淌和谐旋律。
          </li>
          <li>
            <strong>手掌左右轻移</strong>：连续调节演奏疏密——<strong>偏左=舒缓长音 · 居中=流畅旋律 · 偏右=华丽流光琶音</strong>。
          </li>
          <li>
            <strong>AUTO-ARP / GLIDE 双模式（快捷键 M）</strong>：默认 <strong>AUTO-ARP</strong> 悬停自动卡拍流淌琶音；切至 <strong>GLIDE 滑音独奏</strong> 时悬停不连发，跨入新音高才响单音。
          </li>
          <li>
            <strong>轻握拳 / 放下手</strong>：瞬间静音休止，零误触、零手累。
          </li>
        </ul>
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
    </aside>
  );
}
