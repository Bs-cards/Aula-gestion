import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import { Alerta, Campo } from '../components/ui.jsx';

export default function Login() {
  const { login } = useAuth();
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    if (!correo.trim() || !password) return setError('Ingresa tu correo y contraseña');
    setEnviando(true);
    setError('');
    try {
      await login(correo, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="login">
      <div className="login-panel">
        <div className="login-lema">
          <span className="marca-logo grande" aria-hidden="true">A</span>
          <h1>AulaGestión</h1>
          <p>Estudiantes, cursos, matrículas, asistencia y pagos en un solo lugar.</p>
        </div>
        <form className="login-form" onSubmit={enviar} noValidate>
          <h2>Iniciar sesión</h2>
          <Alerta>{error}</Alerta>
          <Campo label="Correo electrónico">
            <input type="email" autoComplete="username" value={correo} onChange={(e) => setCorreo(e.target.value)} />
          </Campo>
          <Campo label="Contraseña">
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Campo>
          <button className="btn btn-bloque" disabled={enviando}>{enviando ? 'Ingresando…' : 'Ingresar'}</button>
        </form>
      </div>
    </div>
  );
}
