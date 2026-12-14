import { X } from 'lucide-react';

interface GestureHintDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function GestureHintDrawer({ open, onClose }: GestureHintDrawerProps) {
  if (!open) return null;

  return (
    <aside className="guide-drawer" role="dialog" aria-label="双手合奏家手势指南">
      <div className="guide-header">
        <span className="guide-title">AIR LOOP · 双手合奏家指南</span>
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
        <h3>左手 · 乐队指挥 &amp; 空间氛围（零瞄准）</h3>
        <ul className="guide-list">
          <li>
            <strong>伸出 1–5 根手指</strong>：像乐队指挥一样实时增减伴奏层次——<strong>1 指鼓组 → 2 指+贝斯 → 3 指+和弦 → 4 指+琶音 → 5 指全乐队满编爆发</strong>！放下左手离开镜头时，伴奏会保持当前编曲继续播放。
          </li>
          <li>
            <strong>握拳（0 指）</strong>：触发瞬时 <strong>BEAT DROP</strong> 蓄力留白，松手张掌瞬间全乐队炸回。
          </li>
          <li>
            <strong>手掌上下微抬</strong>：温和柔顺地塑形空间明暗与混响（始终保留温暖中频，绝不闷死声音）。
          </li>
        </ul>
      </section>

      <section className="guide-section">
        <h3>右手 · 五指空气乐器（完全不用瞄准琴弦或按钮）</h3>
        <ul className="guide-list">
          <li>
            <strong>大拇指轻触食 / 中 / 无名 / 小指</strong>：像弹空气钢琴/手碟一样，直接奏响当前调式的 4 个黄金音符，怎么弹都和谐好听。
          </li>
          <li>
            <strong>手掌抬高 / 放低</strong>：自动在<strong>温暖低音区</strong>与<strong>清亮高音区</strong>间无缝切换，轻松覆盖 8 个不重复乐音。
          </li>
          <li>
            <strong>张掌左右轻挥</strong>：触发一串流光溢彩的<strong>自动琶音扫弦</strong>（从左往右为上行华彩、从右往左为下行回落），3D 铜弦同步共振发光！
          </li>
        </ul>
      </section>

      <section className="guide-section">
        <h3>鼠标 / 触控与快捷控制台</h3>
        <ul className="guide-list">
          <li>
            <strong>6 种隔空绝配乐器</strong>：可在底部控台或 <strong>SEQ</strong> 随时切换<strong>空灵手碟、铜弦竖琴、罗德电钢、水晶八音盒、暖木马林巴、星尘玻璃钟琴</strong>。
          </li>
          <li>
            <strong>低频开关交给鼠标</strong>：开启叠录（OVERDUB）、切曲风、切 Pattern 变体（A/B/C）与录制混音（REC）直接在界面一键点击，让隔空手势 100% 专注于享受演奏。
          </li>
          <li>
            <strong>3D 实体机台直触</strong>：鼠标依然可以直接按住扫弦、拖拽电木旋钮、点击发光按键，或在空白桌面自由 360° 环绕欣赏模拟录音棚。
          </li>
        </ul>
      </section>
    </aside>
  );
}
