export default function Chart({ rows, fmt }) {
  const max = Math.max(1, ...rows.map(r => r[1])), h = rows.length * 44 + 30;
  return <svg viewBox={`0 0 360 ${h}`} width="100%" fill="currentColor" fontSize="11" role="img" aria-label={rows.map(r => `${r[0]} ${fmt(r[1])}`).join(', ')}>
    {[0, .5, 1].map(p => <g key={p}><line x1={10 + p * 320} x2={10 + p * 320} y1="0" y2={h - 20} stroke="#9ab" />
      <text x={10 + p * 320} y={h - 6} textAnchor={p === 0 ? 'start' : p === 1 ? 'end' : 'middle'}>{fmt(Math.round(max * p))}</text></g>)}
    {rows.map(([name, v], i) => <g key={name}><text x="12" y={i * 44 + 14}>{name}: {fmt(v)}</text>
      <rect x="10" y={i * 44 + 20} height="14" width={v / max * 320} fill="#0f6b55" /></g>)}
  </svg>;
}
