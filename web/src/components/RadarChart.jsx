export default function RadarChart({ data = [], size = 280 }) {
  if (!data.length) return null;
  const center = size / 2;
  const radius = center - 48;
  const point = (index, scale) => {
    const angle = -Math.PI / 2 + index * Math.PI * 2 / data.length;
    return [center + Math.cos(angle) * radius * scale, center + Math.sin(angle) * radius * scale];
  };
  const polygon = (scale) => data.map((_, index) => point(index, scale).join(",")).join(" ");
  const values = data.map((item, index) => point(index, Math.max(item.score, 4) / 100).join(",")).join(" ");
  return (
    <svg className="radar" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="能力雷达图">
      {[0.25, 0.5, 0.75, 1].map((scale) => <polygon key={scale} points={polygon(scale)} className="radar-ring" />)}
      {data.map((_, index) => {
        const [x, y] = point(index, 1);
        return <line key={index} x1={center} y1={center} x2={x} y2={y} className="radar-axis" />;
      })}
      <polygon points={values} className="radar-value" />
      {data.map((item, index) => {
        const [x, y] = point(index, 1.18);
        return <text key={item.tag} x={x} y={y} textAnchor="middle" dominantBaseline="middle">{item.label}</text>;
      })}
    </svg>
  );
}

