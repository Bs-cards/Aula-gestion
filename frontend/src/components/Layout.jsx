import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { NAV } from '../lib/permisos.js';
import { ROLES_ETIQUETA } from '../lib/format.js';

export default function Layout() {
  const { user, logout } = useAuth();
  const [abierto, setAbierto] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setAbierto(false), [pathname]);

  const items = NAV.filter((n) => n.roles.includes(user.rol));
  return (
    <div className="app">
      <header className="barra-movil">
        <button className="icono-btn" onClick={() => setAbierto(true)} aria-label="Abrir menú">☰</button>
        <strong>AulaGestión</strong>
      </header>
      {abierto && <div className="velo" onClick={() => setAbierto(false)} />}
      <aside className={`lateral${abierto ? ' abierto' : ''}`}>
        <div className="marca">
          <span className="marca-logo" aria-hidden="true">A</span>
          <span>AulaGestión</span>
        </div>
        <nav aria-label="Principal">
          {items.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `nav-item${isActive ? ' activo' : ''}`}>
              <span className="nav-ico" aria-hidden="true">{n.icono}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="usuario">
          <div className="usuario-nombre">{user.nombre}</div>
          <div className="usuario-rol">{ROLES_ETIQUETA[user.rol]}</div>
          <button className="btn btn-sec btn-peq" onClick={logout}>Cerrar sesión</button>
        </div>
      </aside>
      <main className="contenido" id="contenido">
        <Outlet />
      </main>
    </div>
  );
}
