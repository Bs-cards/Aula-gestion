import { useEffect, useState } from 'react';
import { api, qs } from '../api.js';
import { useFetch } from '../hooks.js';
import { Alerta, Cargando, Encabezado, Tabla, useToast } from '../components/ui.jsx';
import { hoyISO } from '../lib/format.js';

const ESTADOS = [
  ['presente', 'Presente'],
  ['tarde', 'Tarde'],
  ['ausente', 'Ausente'],
  ['justificado', 'Justificado'],
];

function Sesion({ cursoId }) {
  const toast = useToast();
  const [fecha, setFecha] = useState(hoyISO());
  const { data, cargando, error } = useFetch(cursoId && fecha ? `/asistencia${qs({ curso_id: cursoId, fecha })}` : null);
  const [filas, setFilas] = useState([]);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => { setFilas(data ?? []); }, [data]);
  const poner = (id, campo, valor) => setFilas((fs) => fs.map((f) => (f.matricula_id === id ? { ...f, [campo]: valor } : f)));
  const sinMarcar = filas.filter((f) => !f.estado).length;

  async function guardar() {
    const registros = filas.filter((f) => f.estado).map((f) => ({ matricula_id: f.matricula_id, estado: f.estado, observacion: f.observacion || null }));
    if (!registros.length) return toast('Marca al menos un estudiante antes de guardar.', 'error');
    setGuardando(true);
    try {
      await api.put('/asistencia', { curso_id: Number(cursoId), fecha, registros });
      toast(`Asistencia guardada (${registros.length} estudiantes).`);
    } catch (e) { toast(e.message, 'error'); } finally { setGuardando(false); }
  }

  return (
    <>
      <div className="filtros">
        <label className="inline">Fecha de la sesión <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
        <button className="btn btn-sec" onClick={() => setFilas(filas.map((f) => ({ ...f, estado: f.estado || 'presente' })))} disabled={!filas.length}>Marcar pendientes como presentes</button>
      </div>
      <Alerta>{error}</Alerta>
      {cargando && !data ? <Cargando /> : !filas.length ? (
        <div className="vacio">Este curso no tiene estudiantes matriculados.</div>
      ) : (
        <>
          <div className="lista-asistencia">
            {filas.map((f) => (
              <div className="asis-fila" key={f.matricula_id}>
                <div className="asis-nombre">{f.estudiante_nombre}</div>
                <div className="segmentos" role="radiogroup" aria-label={`Asistencia de ${f.estudiante_nombre}`}>
                  {ESTADOS.map(([v, et]) => (
                    <button key={v} type="button" role="radio" aria-checked={f.estado === v} className={`seg seg-${v}${f.estado === v ? ' sel' : ''}`} onClick={() => poner(f.matricula_id, 'estado', v)}>{et}</button>
                  ))}
                </div>
                <input className="asis-obs" placeholder="Observación" aria-label={`Observación de ${f.estudiante_nombre}`} maxLength={255} value={f.observacion ?? ''} onChange={(e) => poner(f.matricula_id, 'observacion', e.target.value)} />
              </div>
            ))}
          </div>
          <div className="barra-guardar">
            <span>{sinMarcar ? `${sinMarcar} sin marcar` : 'Todos marcados'}</span>
            <button className="btn" onClick={guardar} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar asistencia'}</button>
          </div>
        </>
      )}
    </>
  );
}

function Resumen({ cursoId }) {
  const { data, cargando, error } = useFetch(`/asistencia/resumen${qs({ curso_id: cursoId })}`);
  const pct = (f) => (f.sesiones ? `${Math.round(((f.presentes + f.tardes) / f.sesiones) * 100)}%` : '—');
  const columnas = [
    { clave: 'estudiante_nombre', etiqueta: 'Estudiante' },
    { clave: 'presentes', etiqueta: 'Presente', clase: 'num' },
    { clave: 'tardes', etiqueta: 'Tarde', clase: 'num' },
    { clave: 'ausentes', etiqueta: 'Ausente', clase: 'num' },
    { clave: 'justificados', etiqueta: 'Justificado', clase: 'num' },
    { clave: 'sesiones', etiqueta: 'Sesiones', clase: 'num' },
    { clave: 'pct', etiqueta: '% asistencia', clase: 'num', render: pct },
  ];
  return (
    <>
      <Alerta>{error}</Alerta>
      {cargando && !data ? <Cargando /> : <Tabla columnas={columnas} filas={data} claveFila="matricula_id" vacio="Sin estudiantes matriculados." />}
    </>
  );
}

export default function Asistencia() {
  const cursos = useFetch('/cursos?activo=true');
  const [cursoId, setCursoId] = useState('');
  const [vista, setVista] = useState('sesion');
  useEffect(() => { if (!cursoId && cursos.data?.length) setCursoId(String(cursos.data[0].id)); }, [cursos.data, cursoId]);

  return (
    <>
      <Encabezado titulo="Asistencia" subtitulo="Registro por sesión y seguimiento de cada grupo." />
      <Alerta>{cursos.error}</Alerta>
      {cursos.cargando ? <Cargando /> : !cursos.data?.length ? (
        <div className="vacio">No tienes cursos activos disponibles para registrar asistencia.</div>
      ) : (
        <>
          <div className="filtros">
            <select aria-label="Curso" value={cursoId} onChange={(e) => setCursoId(e.target.value)}>
              {cursos.data.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
            <div className="pestanas" role="tablist">
              <button role="tab" aria-selected={vista === 'sesion'} className={vista === 'sesion' ? 'sel' : ''} onClick={() => setVista('sesion')}>Registrar sesión</button>
              <button role="tab" aria-selected={vista === 'resumen'} className={vista === 'resumen' ? 'sel' : ''} onClick={() => setVista('resumen')}>Resumen del curso</button>
            </div>
          </div>
          {cursoId && (vista === 'sesion' ? <Sesion key={cursoId} cursoId={cursoId} /> : <Resumen key={cursoId} cursoId={cursoId} />)}
        </>
      )}
    </>
  );
}
