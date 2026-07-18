import { useMemo } from "react";

const COLORS = ["#f0f3f1", "#dff4e5", "#b9e8c8", "#7fd69a", "#35b86c"];

export default function Heatmap({ daily = [] }) {
  const columns = useMemo(() => {
    const values = new Map(daily.map((item) => [item.date, item.count]));
    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - 181 - start.getDay());
    const result = [];
    const cursor = new Date(start);
    while (cursor <= end) {
      const week = [];
      for (let day = 0; day < 7; day += 1) {
        const iso = cursor.toISOString().slice(0, 10);
        const count = values.get(iso) || 0;
        week.push({ iso, count, level: count ? Math.min(4, Math.ceil(count / 2)) : 0 });
        cursor.setDate(cursor.getDate() + 1);
      }
      result.push(week);
    }
    return result.slice(-26);
  }, [daily]);

  return (
    <div className="heatmap-wrap">
      <div className="heatmap-weekdays"><span>一</span><span>三</span><span>五</span></div>
      <div className="heatmap-grid">
        {columns.map((week, weekIndex) => (
          <div className="heatmap-column" key={weekIndex}>
            {week.map((cell) => (
              <span
                className="heatmap-cell"
                key={cell.iso}
                style={{ background: COLORS[cell.level] }}
                title={`${cell.iso} · ${cell.count} 题`}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="heatmap-legend"><span>少</span>{COLORS.map((color) => <i key={color} style={{ background: color }} />)}<span>多</span></div>
    </div>
  );
}

