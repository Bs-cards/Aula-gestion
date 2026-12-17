/** Gráfico de barras horizontales con CSS (sin dependencias). items: [{ etiqueta, valor, texto? }] */
export default function Barras({ items, max, vacio = 'Sin datos para este periodo.' }) {
  if (!items.length) return <div className="vacio vacio-peq">{vacio}</div>;
  const tope = max ?? Math.max(...items.map((i) => i.valor), 1);
  return (
    <ul className="barras">
      {items.map((i) => (
        <li key={i.etiqueta}>
          <span className="barra-et" title={i.etiqueta}>{i.etiqueta}</span>
          <span className="barra-pista" aria-hidden="true">
            <span className="barra-relleno" style={{ width: `${Math.min(100, (i.valor / tope) * 100)}%` }} />
          </span>
          <span className="barra-val">{i.texto ?? i.valor}</span>
        </li>
      ))}
    </ul>
  );
}
