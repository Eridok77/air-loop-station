import { X } from 'lucide-react';

interface GestureHintDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function GestureHintDrawer({ open, onClose }: GestureHintDrawerProps) {
  if (!open) return null;

  return (
    <aside className="guide-drawer" role="dialog" aria-label="手势与交互指南">
      <div className="guide-header">
        <span className="guide-title">AIR LOOP · 操作与手势指南</span>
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
        <h3>左手 · 隔空 DJ 效果器（开启摄像头后）</h3>
        <ul className="guide-list">
          <li>
            <strong>上下移动手掌</strong>：平滑扫频控制中央大旋钮 <strong>FILTER</strong>（滤波截止频率与空间混响）。
          </li>
          <li>
            <strong>握拳保持</strong>：触发瞬时 <strong>BEAT DROP</strong> 静音鼓/贝斯基底，松开手掌瞬间炸回节拍。
          </li>
        </ul>
      </section>

      <section className="guide-section">
        <h3>右手 · 隔空演奏与切轨（单手在中右侧即可直接玩）</h3>
        <ul className="guide-list">
          <li>
            <strong>食指划过右侧 6 根铜弦</strong>：实时拨弦发声（支持单手快速扫弦）；打开 <strong>OVERDUB</strong> 拨杆即可按 16 分音符自动量化叠录进 4 小节循环。
          </li>
          <li>
            <strong>移动准星靠近按键并捏合（Pinch）</strong>：靠近 1–4 号 Loop 按键、POWER 或 OVERDUB 时准星会自动磁吸，轻捏大拇指与食指即可切换。
          </li>
          <li>
            <strong>小技巧</strong>：把手保持在右下角监控窗的虚线框内，即可轻松覆盖整台机器的所有琴弦与按键。
          </li>
        </ul>
      </section>

      <section className="guide-section">
        <h3>鼠标 / 触控双模操作</h3>
        <ul className="guide-list">
          <li>
            <strong>按住左右划过琴弦</strong>：连续扫弦演奏；单击单根琴弦可精确拨响。
          </li>
          <li>
            <strong>上下拖拽任意电木旋钮</strong>：调节 FILTER / RES / REVERB / DRIVE / MASTER / TEMPO。
          </li>
          <li>
            <strong>单击 / 右键 1–4 发光按键</strong>：左键开关轨道静音，右键（或左下角 A/B/C 标签）切换律动变体。
          </li>
          <li>
            <strong>多视角切换与自由环绕</strong>：顶栏可一键切换 <strong>FRONT / 3/4 / TOP / STRINGS</strong> 四个机位；在桌面空白处按住左键拖拽可自由 360° 旋转视角，滚轮可平滑缩放，操作硬件控件时会自动锁定相机防误触。
          </li>
        </ul>
      </section>
    </aside>
  );
}
