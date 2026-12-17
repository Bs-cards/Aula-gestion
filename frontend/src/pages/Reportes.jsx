import { useState } from 'react';
import { qs } from '../api.js';
import { useFetch } from '../hooks.js';
import Barras from '../components/Barras.jsx';
import { Alerta, Cargando, Encabezado, Tabla } from '../components/ui.jsx';
import { formatoMoneda } from '../lib/format.js';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const etiquetaMes = (m) => `${MESES[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;

export default function Reportes() {
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const periodo = qs({ desde, hasta });
  const invalido = desde && hasta && hasta < desde;
  const { data, cargando, error } = useFetch(invalido ? null : `/reportes/resumen${periodo}`);

  const t = data?.totales;
  const columnasSaldo = [
    { clave: 'estudiante', etiqueta: 'Estudiante' },
    { clave: 'curso', etiqueta: 'Curso' },
    { clave: 'pagado', etiqueta: 'Pagado', clase: 'num', render: (s) => formatoMoneda(s.pagado) },
    { clave: 'saldo', etiqueta: 'Saldo', clase: 'num', render: (s) => <strong className="texto-alerta">{formatoMoneda(s.saldo)}</strong> },
  ];

  return (
    <>
      <Encabezado titulo="Reportes" subtitulo="Indicadores administrativos por periodo.">
        <a className="btn btn-sec" href={`/api/reportes/pagos.csv${periodo}`} download>Descargar pagos (CSV)</a>
      </Encabezado>
      <div className="filtros">
        <label className="inline">Desde <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label className="inline">Hasta <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
        {(desde || hasta) && <button className="btn btn-sec btn-peq" onClick={() => { setDesde(''); setHasta(''); }}>Quitar filtro</button>}
      </div>
      <Alerta>{invalido ? 'La fecha final no puede ser anterior a la inicial.' : error}</Alerta>
      {cargando && !data ? <Cargando /> : data && (
        <>
          <div className="tarjetas">
            <div className="tarjeta"><span>Estudiantes activos</span><strong>{t.estudiantes_activos}</strong></div>
            <div className="tarjeta"><span>Cursos activos</span><strong>{t.cursos_activos}</strong></div>
            <div className="tarjeta"><span>Matrículas activas</span><strong>{t.matriculas_activas}</strong></div>
            <div className="tarjeta destacada"><span>Ingresos del periodo</span><strong>{formatoMoneda(t.ingresos_periodo)}</strong></div>
            <div className="tarjeta"><span>Saldo pendiente total</span><strong>{formatoMoneda(t.saldo_pendiente_total)}</strong></div>
          </div>
          <div className="rejilla-2">
            <section className="panel-caja">
              <h2>Ocupación de cursos</h2>
              <Barras items={data.matriculas_por_curso.map((c) => ({ etiqueta: c.curso, valor: c.matriculados, texto: `${c.matriculados}/${c.cupo}` }))} max={Math.max(...data.matriculas_por_curso.map((c) => c.cupo), 1)} vacio="No hay cursos activos." />
            </section>
            <section className="panel-caja">
              <h2>Asistencia por curso</h2>
              <Barras items={data.asistencia_por_curso.filter((c) => c.porcentaje != null).map((c) => ({ etiqueta: c.curso, valor: c.porcentaje, texto: `${c.porcentaje}%` }))} max={100} vacio="Aún no hay asistencia registrada en este periodo." />
            </section>
            <section className="panel-caja">
              <h2>Ingresos por mes</h2>
              <Barras items={data.ingresos_por_mes.map((m) => ({ etiqueta: etiquetaMes(m.mes), valor: m.total, texto: formatoMoneda(m.total) }))} vacio="No hay pagos en este periodo." />
            </section>
            <section className="panel-caja ancho">
              <h2>Mayores saldos pendientes</h2>
              <Tabla columnas={columnasSaldo} filas={data.saldos_pendientes} claveFila="matricula_id" vacio="No hay saldos pendientes." />
            </section>
          </div>
        </>
      )}
    </>
  );
}
