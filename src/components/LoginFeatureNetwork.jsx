import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Calendar,
  CloudSun,
  FileText,
  Music,
  SlidersHorizontal,
  Target,
} from 'lucide-react';

const LOGIN_3D_FEATURES = [
  {
    id: 'goals',
    side: 'left',
    anchorRatio: 0.30,
    offsetClass: 'xl:-translate-x-4',
    delay: '0s',
    flowDelay: '0s',
    icon: Target,
    accent: '#6366F1',
    iconBg: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
    badge: 'Ưu tiên',
    title: 'Mục tiêu & Công việc',
    desc: 'Quản lý việc theo ngày, đặt ưu tiên và ghim lên Mục tiêu trọng tâm.',
  },
  {
    id: 'schedule',
    side: 'left',
    anchorRatio: 0.50,
    offsetClass: 'lg:-translate-x-4 xl:-translate-x-10',
    delay: '-2.4s',
    flowDelay: '-1.4s',
    icon: Calendar,
    accent: '#0EA5E9',
    iconBg: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
    badge: '24 giờ',
    title: 'Lịch trình theo giờ',
    desc: 'Kéo thả khung giờ chuẩn 24h và theo dõi lịch tháng trực quan.',
  },
  {
    id: 'notes',
    side: 'left',
    anchorRatio: 0.70,
    offsetClass: 'xl:-translate-x-2',
    delay: '-4.8s',
    flowDelay: '-2.8s',
    icon: FileText,
    accent: '#10B981',
    iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
    badge: 'Đồng bộ',
    title: 'Ghi chú liên kết',
    desc: 'Ghi nhanh ý tưởng, gắn tag và liên kết trực tiếp với công việc.',
  },
  {
    id: 'weather',
    side: 'right',
    anchorRatio: 0.30,
    offsetClass: 'xl:translate-x-4',
    delay: '-1.2s',
    flowDelay: '-0.7s',
    icon: CloudSun,
    accent: '#F59E0B',
    iconBg: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
    badge: 'Hôm nay',
    title: 'Thời tiết trực tiếp',
    desc: 'Tự động lấy nhiệt độ, độ ẩm và dự báo mưa theo vị trí hiện tại.',
  },
  {
    id: 'media',
    side: 'right',
    anchorRatio: 0.50,
    offsetClass: 'lg:translate-x-4 xl:translate-x-10',
    delay: '-3.6s',
    flowDelay: '-2.1s',
    icon: Music,
    accent: '#F43F5E',
    iconBg: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
    badge: 'Media',
    title: 'Nhạc & Lời bài hát',
    desc: 'Điều khiển trình phát nhạc trên máy và xem lời bài hát đồng bộ.',
  },
  {
    id: 'appearance',
    side: 'right',
    anchorRatio: 0.70,
    offsetClass: 'xl:translate-x-2',
    delay: '-5.8s',
    flowDelay: '-3.4s',
    icon: SlidersHorizontal,
    accent: '#8B5CF6',
    iconBg: 'bg-violet-500/15 text-violet-600 dark:text-violet-300',
    badge: 'Cá nhân hóa',
    title: 'Kính lỏng & Nền động',
    desc: 'Tùy chỉnh độ mờ kính, video nền, màu theo Avatar và kết nối MCP.',
  },
];

function getRelativeBox(el, root) {
  const er = el.getBoundingClientRect();
  const rr = root.getBoundingClientRect();
  return {
    left: er.left - rr.left,
    right: er.right - rr.left,
    top: er.top - rr.top,
    height: er.height,
    midY: er.top - rr.top + er.height / 2,
  };
}

function buildSmoothCurve(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const cx1 = x1 + dx * 0.48;
  const cx2 = x2 - dx * 0.48;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${y1.toFixed(1)}, ${cx2.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export default function LoginFeatureNetwork({ darkMode, children }) {
  const wrapperRef = useRef(null);
  const centerRef = useRef(null);
  const cardRefs = useRef({});
  const [hoveredId, setHoveredId] = useState(null);
  const [graph, setGraph] = useState({ width: 0, height: 0, edges: [] });

  const recomputeLines = useCallback(() => {
    const wrapper = wrapperRef.current;
    const centerEl = centerRef.current;
    if (!wrapper || !centerEl) return;

    const wr = wrapper.getBoundingClientRect();
    if (wr.width < 960) {
      setGraph((prev) => (prev.edges.length ? { width: 0, height: 0, edges: [] } : prev));
      return;
    }

    const centerBox = getRelativeBox(centerEl, wrapper);
    const edges = [];

    for (const feat of LOGIN_3D_FEATURES) {
      const el = cardRefs.current[feat.id];
      if (!el) continue;
      const box = getRelativeBox(el, wrapper);
      const isLeft = feat.side === 'left';

      // Anchor slightly underneath each frosted card so 3D bobbing stays seamlessly tucked behind
      const x1 = isLeft ? box.right - 16 : box.left + 16;
      const y1 = box.midY;
      const x2 = isLeft ? centerBox.left + 16 : centerBox.right - 16;
      const y2 = centerBox.top + centerBox.height * feat.anchorRatio;

      edges.push({
        id: feat.id,
        color: feat.accent,
        flowDelay: feat.flowDelay,
        d: buildSmoothCurve(x1, y1, x2, y2),
      });
    }

    setGraph({ width: wr.width, height: wr.height, edges });
  }, []);

  useLayoutEffect(() => {
    const raf = requestAnimationFrame(recomputeLines);
    const settledTimer = setTimeout(recomputeLines, 420);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(settledTimer);
    };
  }, [recomputeLines]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const centerEl = centerRef.current;
    if (!wrapper) return undefined;

    let rafId = null;
    const schedule = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(recomputeLines);
    };

    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    if (ro) {
      ro.observe(wrapper);
      if (centerEl) ro.observe(centerEl);
      Object.values(cardRefs.current).forEach((el) => {
        if (el) ro.observe(el);
      });
    }
    window.addEventListener('resize', schedule);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [recomputeLines]);

  const renderColumn = (side, extraClass = '') => {
    const floatAnimClass = side === 'left' ? 'login-float-left' : 'login-float-right';
    return (
      <div
        className={`relative z-10 hidden lg:flex flex-col gap-8 xl:gap-10 w-[232px] xl:w-[252px] shrink-0 ${extraClass}`}
      >
        {LOGIN_3D_FEATURES.filter((f) => f.side === side).map((feat) => {
          const FeatIcon = feat.icon;
          const highlighted = hoveredId === feat.id;
          return (
            <div
              key={feat.id}
              ref={(el) => {
                cardRefs.current[feat.id] = el;
              }}
              onMouseEnter={() => setHoveredId(feat.id)}
              onMouseLeave={() => setHoveredId((cur) => (cur === feat.id ? null : cur))}
              style={{ animationDelay: feat.delay }}
              className={`login-float-card ${floatAnimClass} ${feat.offsetClass} rounded-2xl liquid-panel border ${
                highlighted
                  ? 'border-indigo-400/75 dark:border-indigo-400/50'
                  : 'border-white/75 dark:border-white/15'
              } bg-white/60 dark:bg-slate-900/60 backdrop-blur-2xl p-3.5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.85),0_20px_44px_rgba(15,23,42,0.12)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.14),0_22px_50px_rgba(0,0,0,0.45)] cursor-default`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div
                  className={`w-8 h-8 rounded-xl ${feat.iconBg} flex items-center justify-center shrink-0`}
                >
                  <FeatIcon className="w-4 h-4" />
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/70 dark:bg-white/10 border border-white/60 dark:border-white/15 text-slate-600 dark:text-slate-300">
                  {feat.badge}
                </span>
              </div>
              <div className="text-[12.5px] font-bold text-slate-900 dark:text-white leading-snug">
                {feat.title}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300/85 leading-relaxed mt-1">
                {feat.desc}
              </p>
            </div>
          );
        })}
      </div>
    );
  };

  const baseLineColor = darkMode ? 'rgba(226, 232, 240, 0.24)' : 'rgba(71, 85, 105, 0.2)';
  const pulseNeutralColor = darkMode ? 'rgba(165, 180, 252, 0.65)' : 'rgba(99, 102, 241, 0.55)';

  return (
    <div
      ref={wrapperRef}
      className="my-auto relative w-full max-w-[1280px] flex items-center justify-center gap-10 xl:gap-16 2xl:gap-20 px-4 py-6 lg:py-4"
    >
      {/* Clean Hairline SVG Connector Layer */}
      {graph.width > 0 && graph.edges.length > 0 && (
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${graph.width} ${graph.height}`}
          className="hidden lg:block pointer-events-none absolute inset-0 w-full h-full z-0 overflow-visible"
        >
          <defs>
            <linearGradient id="ff-hairline-fade" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="white" stopOpacity="0.2" />
              <stop offset="22%" stopColor="white" stopOpacity="1" />
              <stop offset="78%" stopColor="white" stopOpacity="1" />
              <stop offset="100%" stopColor="white" stopOpacity="0.2" />
            </linearGradient>
            <mask id="ff-hairline-mask">
              <rect width="100%" height="100%" fill="url(#ff-hairline-fade)" />
            </mask>
          </defs>

          <g mask="url(#ff-hairline-mask)">
            {graph.edges.map((edge) => {
              const isHighlighted = hoveredId === edge.id;
              const dimmed = hoveredId && !isHighlighted;

              return (
                <g
                  key={edge.id}
                  style={{
                    opacity: dimmed ? 0.35 : 1,
                    transition: 'opacity 250ms ease',
                  }}
                >
                  {/* Subtle hairline curve */}
                  <path
                    d={edge.d}
                    fill="none"
                    stroke={isHighlighted ? edge.color : baseLineColor}
                    strokeOpacity={isHighlighted ? 0.65 : 1}
                    strokeWidth={isHighlighted ? 1.6 : 1}
                    strokeLinecap="round"
                  />
                  {/* Soft traveling beam */}
                  <path
                    d={edge.d}
                    fill="none"
                    stroke={isHighlighted ? edge.color : pulseNeutralColor}
                    strokeOpacity={isHighlighted ? 0.95 : 0.75}
                    strokeWidth={isHighlighted ? 2 : 1.35}
                    strokeDasharray="24 140"
                    strokeLinecap="round"
                    style={{ animationDelay: edge.flowDelay }}
                    className="login-network-flow"
                  />
                </g>
              );
            })}
          </g>
        </svg>
      )}

      {renderColumn('left')}

      <div ref={centerRef} className="relative z-10 w-full max-w-[404px] shrink-0">
        {children}
      </div>

      {renderColumn('right', 'lg:mt-6')}
    </div>
  );
}
