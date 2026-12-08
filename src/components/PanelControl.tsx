import { useCallback, useEffect, useMemo, useState } from 'react'
import { BadgeCheck, Crown, Eye, LayoutDashboard, MessageCircle, RefreshCw, Search, ShieldAlert, UserX, Users, Wallet, X } from 'lucide-react'
import { fecha, pedir, useClub } from '../lib/club'
import { Acceso } from './ClubAcceso'
import { DarPaquete, Gustos } from './Club'
import { PAQUETES } from './Paquetes'
import { estadoCuenta, pasaFiltro, resumenControl, type Filtro, type FilaControl } from '../../worker/control.ts'
import { IMPRESIONES, IMPRESORAS, UNIVERSOS, type Perfil } from '../../worker/perfil.ts'

/*
 * Panel de control del administrador, con enlace directo: …/#admin
 *
 * Quién se registró, quién entró hace poco y quién no ha vuelto, quién quiere
 * entrar al Club (pulsó pagar) y quién pagó o no. Desde aquí mismo se activa
 * el Club, se da un paquete o se escribe por WhatsApp.
 */

type Cuenta = FilaControl & { perfil: Perfil | null; estado: string | null; regalo: string | null }
type Datos = {
  ahora: number
  cuentas: Cuenta[]
  visitas: { dia: string; n: number }[]
  fallidos: { correo: string; veces: number; ultima: number; tieneCuenta: number }[]
}

const HASHES = ['#admin', '#panel-control']
const enHash = () => HASHES.includes(location.hash)

const hace = (ms: number | null, ahora: number) => {
  if (!ms) return 'nunca'
  const m = Math.round((ahora - ms) / 60_000)
  if (m < 2) return 'ahora mismo'
  if (m < 60) return `hace ${m} min`
  const h = Math.round(m / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.round(h / 24)
  return d < 60 ? `hace ${d} ${d === 1 ? 'día' : 'días'}` : fecha(ms)
}

const nombrePaquete = (id: string) => PAQUETES.find((p) => p.id === id)?.nombre ?? id
const nombreSolicitud = (tipo: string) => (tipo === 'club' ? 'Club Flemin' : nombrePaquete(tipo.slice(8)))
const nombreDe = (lista: readonly { id: string; nombre: string }[], id: string) => lista.find((x) => x.id === id)?.nombre ?? id
const whatsapp = (numero: string, texto: string) => `https://wa.me/${numero.replace(/\D/g, '').replace(/^0/, '593')}?text=${encodeURIComponent(texto)}`

const FILTROS: { id: Filtro; nombre: string }[] = [
  { id: 'todos', nombre: 'Todos' },
  { id: 'recientes', nombre: 'Entraron (7 días)' },
  { id: 'ausentes', nombre: 'No han vuelto' },
  { id: 'quieren', nombre: 'Quieren entrar' },
  { id: 'pagaron', nombre: 'Pagaron' },
  { id: 'noPagaron', nombre: 'No pagaron' },
  { id: 'socios', nombre: 'Socios activos' },
  { id: 'vencidos', nombre: 'Club vencido' },
]

export function PanelControl() {
  const [abierto, setAbierto] = useState(enHash)
  useEffect(() => {
    const cambio = () => setAbierto(enHash())
    window.addEventListener('hashchange', cambio)
    return () => window.removeEventListener('hashchange', cambio)
  }, [])
  const cerrar = useCallback(() => {
    history.replaceState(null, '', location.pathname + location.search)
    setAbierto(false)
  }, [])
  useEffect(() => {
    if (!abierto) return
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && cerrar()
    window.addEventListener('keydown', tecla)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', tecla)
      document.body.style.overflow = ''
    }
  }, [abierto, cerrar])
  if (!abierto) return null

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-[#0b0814] font-chakra text-white" role="dialog" aria-modal aria-label="Panel de control">
      <header className="flex items-center gap-3 border-b border-white/10 bg-gradient-to-r from-[#FF6A13]/30 via-[#FF2D8A]/15 to-transparent px-4 py-3 sm:px-6">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#FFE27A] to-[#FF6A13] text-[#140f22]">
          <LayoutDashboard size={20} strokeWidth={2.4} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] uppercase tracking-[0.28em] text-[#FFC23D]">Solo administrador</p>
          <p className="truncate font-flemin text-xl leading-tight">Panel de control · Biblioteca Flemin 3D</p>
        </div>
        <button type="button" onClick={cerrar} aria-label="Cerrar" className="grid h-10 w-10 shrink-0 place-items-center bg-white/10 hover:bg-white/20">
          <X size={18} />
        </button>
      </header>
      <div className="sin-barra flex-1 overflow-y-auto">
        <Contenido />
      </div>
    </div>
  )
}

function Contenido() {
  const club = useClub()
  if (!club.cargado) return <p className="p-6 text-white/60">Cargando…</p>
  if (!club.disponible)
    return (
      <div className="mx-auto max-w-md p-6 text-[14px] leading-relaxed text-white/70">
        El panel de control solo funciona en la web principal:{' '}
        <a className="text-[#FFC23D] underline" href="https://biblioteca-3d.fleremiasflemin.workers.dev/#admin">
          biblioteca-3d.fleremiasflemin.workers.dev/#admin
        </a>
      </div>
    )
  if (!club.usuario)
    return (
      <div className="mx-auto flex max-w-md flex-col gap-4 p-6">
        <p className="text-[14px] text-white/70">Entra con tu cuenta de administrador para ver el panel.</p>
        <Acceso />
      </div>
    )
  if (!club.usuario.admin)
    return (
      <div className="mx-auto flex max-w-md items-center gap-3 p-6 text-[14px] text-white/70">
        <ShieldAlert className="shrink-0 text-[#FF7A6B]" /> La cuenta {club.usuario.correo} no es de administrador.
      </div>
    )
  return <Tablero />
}

function Tablero() {
  const [datos, setDatos] = useState<Datos | null>(null)
  const [aviso, setAviso] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [busca, setBusca] = useState('')
  const [cargando, setCargando] = useState(false)
  const [correo, setCorreo] = useState('')

  const cargar = useCallback(() => {
    setCargando(true)
    pedir<Datos>('/admin/control')
      .then((d) => {
        setDatos(d)
        setAviso('')
      })
      .catch((e: Error) => setAviso(e.message))
      .finally(() => setCargando(false))
  }, [])
  useEffect(() => {
    cargar()
  }, [cargar])

  const ahora = datos?.ahora ?? 0
  const resumen = useMemo(() => (datos ? resumenControl(datos.cuentas, ahora) : null), [datos, ahora])
  const lista = useMemo(() => {
    if (!datos) return []
    const q = busca.trim().toLowerCase()
    return datos.cuentas
      .map((c) => ({ c, e: estadoCuenta(c, ahora) }))
      .filter(({ c, e }) => pasaFiltro(e, filtro) && (!q || `${c.nombre ?? ''} ${c.correo} ${c.perfil?.whatsapp ?? ''} ${c.perfil?.ciudad ?? ''}`.toLowerCase().includes(q)))
      .sort((a, b) =>
        filtro === 'quieren'
          ? Math.max(...b.e.pendiente.map((s) => s.fecha)) - Math.max(...a.e.pendiente.map((s) => s.fecha))
          : Math.max(b.c.ultimo_ingreso ?? 0, b.c.visto ?? 0, b.c.creado) - Math.max(a.c.ultimo_ingreso ?? 0, a.c.visto ?? 0, a.c.creado),
      )
  }, [datos, filtro, busca, ahora])

  async function accion(ruta: string, cuerpo: unknown, hecho: string) {
    try {
      await pedir(ruta, cuerpo)
      setAviso(hecho)
      cargar()
    } catch (e) {
      setAviso((e as Error).message)
    }
  }

  if (!datos) return <p className="p-6 text-white/60">{aviso || 'Cargando el panel…'}</p>
  const visitasHoy = datos.visitas[0]?.n ?? 0
  const visitas7 = datos.visitas.slice(0, 7).reduce((t, v) => t + v.n, 0)

  const tarjetas: { filtro: Filtro; titulo: string; n: number; Icono: typeof Users; color: string; nota?: string }[] = [
    { filtro: 'todos', titulo: 'Cuentas', n: resumen!.cuentas, Icono: Users, color: '#FFFFFF', nota: `${resumen!.nuevas7} nuevas esta semana` },
    { filtro: 'recientes', titulo: 'Entraron (7 días)', n: resumen!.recientes, Icono: Eye, color: '#3BE0A0' },
    { filtro: 'ausentes', titulo: 'No han vuelto', n: resumen!.ausentes, Icono: UserX, color: '#A9A3BD', nota: `${resumen!.nuncaVolvieron} nunca volvieron tras registrarse` },
    { filtro: 'quieren', titulo: 'Quieren entrar', n: resumen!.quieren, Icono: Crown, color: '#FFC23D', nota: 'Pulsaron pagar y aún no tienen el acceso' },
    { filtro: 'pagaron', titulo: 'Pagaron', n: resumen!.pagaron, Icono: Wallet, color: '#3BE0A0', nota: `${resumen!.compras} paquetes vendidos` },
    { filtro: 'noPagaron', titulo: 'No pagaron', n: resumen!.noPagaron, Icono: Wallet, color: '#FF7A6B' },
    { filtro: 'socios', titulo: 'Socios activos', n: resumen!.socios, Icono: BadgeCheck, color: '#FFC23D' },
    { filtro: 'vencidos', titulo: 'Club vencido', n: resumen!.vencidos, Icono: ShieldAlert, color: '#FF7A6B' },
  ]

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center gap-3 text-[13px] text-white/60">
        <span>
          Visitas a la web: <b className="text-white">{visitasHoy}</b> hoy · <b className="text-white">{visitas7}</b> en 7 días · {resumen!.descargas} descargas en total
        </span>
        <button type="button" onClick={cargar} className="btn-juego ml-auto !h-9 !px-3 !text-[12px]">
          <RefreshCw size={14} className={cargando ? 'animate-spin' : ''} /> Actualizar
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {tarjetas.map((t) => (
          <button
            key={t.filtro}
            type="button"
            onClick={() => setFiltro(t.filtro)}
            className={`flex flex-col gap-1 p-3 text-left ring-1 ring-inset transition ${filtro === t.filtro ? 'bg-white/[0.1] ring-[#FFC23D]/70' : 'bg-white/[0.04] ring-white/10 hover:bg-white/[0.07]'}`}
          >
            <span className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-white/55">
              <t.Icono size={13} style={{ color: t.color }} /> {t.titulo}
            </span>
            <span className="font-flemin text-3xl leading-none tabular-nums">{t.n}</span>
            {t.nota && <span className="text-[11px] leading-snug text-white/45">{t.nota}</span>}
          </button>
        ))}
      </div>

      {aviso && <p className="bg-white/[0.06] px-3 py-2 text-[13px] text-white/80">{aviso}</p>}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFiltro(f.id)}
              className={`px-2.5 py-1.5 text-[11.5px] font-bold uppercase tracking-[0.1em] transition ${filtro === f.id ? 'bg-[#FFC23D] text-[#1a1033]' : 'bg-white/[0.06] text-white/60 hover:text-white'}`}
            >
              {f.nombre}
            </button>
          ))}
        </div>
        <label className="flex flex-1 items-center gap-2 bg-white/[0.07] px-3 py-2 ring-1 ring-inset ring-white/15 sm:max-w-xs sm:ml-auto">
          <Search size={14} className="text-white/40" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nombre, correo, ciudad…" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-white/35" />
        </label>
      </div>

      <ul className="flex flex-col gap-1.5">
        {lista.map(({ c, e }) => (
          <li key={c.id} className="flex flex-col gap-2 bg-white/[0.04] p-3 ring-1 ring-inset ring-white/[0.06] lg:flex-row lg:items-start">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${e.reciente ? 'bg-[#3BE0A0]' : 'bg-white/25'}`} title={e.reciente ? 'Entró esta semana' : 'No ha vuelto esta semana'} />
                <span className="font-semibold">{c.nombre ?? 'Sin nombre'}</span>
                <button type="button" onClick={() => setCorreo(c.correo)} className="truncate text-[13px] text-white/55 hover:text-[#FFC23D]" title="Usar este correo en «Dar un paquete»">
                  {c.correo}
                </button>
                {e.socio ? (
                  <Etiqueta color="#3BE0A0">Socio hasta {fecha(c.vence!)}</Etiqueta>
                ) : e.vencido ? (
                  <Etiqueta color="#FF7A6B">Club vencido {fecha(c.vence!)}</Etiqueta>
                ) : null}
                {c.compras.map((p) => (
                  <Etiqueta key={p} color="#8AB4FF">Compró {nombrePaquete(p)}</Etiqueta>
                ))}
                {!e.pago && <Etiqueta color="#A9A3BD">No ha pagado</Etiqueta>}
                {e.pendiente.map((s) => (
                  <Etiqueta key={s.tipo} color="#FFC23D">
                    Quiere {nombreSolicitud(s.tipo)} · {s.medio} · {hace(s.fecha, ahora)}
                    {s.veces > 1 ? ` (${s.veces} veces)` : ''}
                  </Etiqueta>
                ))}
              </div>
              <p className="mt-1 text-[12px] text-white/50">
                Registro {fecha(c.creado)} · Último ingreso {hace(Math.max(c.ultimo_ingreso ?? 0, c.visto ?? 0) || null, ahora)}
                {c.ingresos > 0 && ` · ${c.ingresos} ${c.ingresos === 1 ? 'ingreso' : 'ingresos'}`} · {c.descargas} descargas
                {c.regalo && ` · Regalo: ${c.regalo}`}
              </p>
              {c.perfil && (
                <p className="mt-0.5 text-[11.5px] leading-snug text-white/40">
                  {[
                    ...c.perfil.universos.map((id) => nombreDe(UNIVERSOS, id)),
                    ...c.perfil.impresiones.map((id) => nombreDe(IMPRESIONES, id)),
                    c.perfil.impresora && nombreDe(IMPRESORAS, c.perfil.impresora),
                    c.perfil.ciudad,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  {c.perfil.pedido && <span className="block text-[#FFC23D]/80">Quiere: {c.perfil.pedido}</span>}
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap gap-1.5">
              {c.perfil?.whatsapp && (
                <a
                  href={whatsapp(c.perfil.whatsapp, `Hola${c.nombre ? ` ${c.nombre.split(' ')[0]}` : ''}, te escribo de la Biblioteca Flemin 3D.`)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-juego !h-8 !px-2.5 !text-[11px]"
                >
                  <MessageCircle size={13} /> WhatsApp
                </a>
              )}
              {e.pendiente
                .filter((s) => s.tipo !== 'club')
                .map((s) => (
                  <button key={s.tipo} type="button" onClick={() => accion('/admin/paquete', { correo: c.correo, paquete: s.tipo.slice(8) }, `${nombrePaquete(s.tipo.slice(8))} activado para ${c.correo}.`)} className="btn-juego btn-fuego !h-8 !px-2.5 !text-[11px]">
                    Dar {nombrePaquete(s.tipo.slice(8))}
                  </button>
                ))}
              <button type="button" onClick={() => accion('/admin/activar', { correo: c.correo, dias: 30 }, `Club activado 30 días para ${c.correo}.`)} className={`btn-juego !h-8 !px-2.5 !text-[11px] ${e.pendiente.some((s) => s.tipo === 'club') ? 'btn-fuego' : ''}`}>
                <Crown size={13} /> {e.socio ? '+30 días' : 'Activar Club 30 días'}
              </button>
              {e.socio && (
                <button type="button" onClick={() => confirm(`¿Cortar el Club de ${c.correo}?`) && accion('/admin/activar', { correo: c.correo, dias: -1 }, `Club cortado a ${c.correo}.`)} className="btn-juego !h-8 !px-2.5 !text-[11px]">
                  Cortar
                </button>
              )}
              {e.pendiente.map((s) => (
                <button key={`d-${s.tipo}`} type="button" onClick={() => accion('/admin/solicitud/descartar', { correo: c.correo, tipo: s.tipo }, 'Solicitud quitada de pendientes.')} className="btn-juego !h-8 !px-2.5 !text-[11px]" title="Ya lo atendí / no pagará">
                  Descartar {s.tipo === 'club' ? 'Club' : 'paquete'}
                </button>
              ))}
            </div>
          </li>
        ))}
        {lista.length === 0 && <li className="p-4 text-[13px] text-white/45">No hay cuentas en esta lista.</li>}
      </ul>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="flex flex-col gap-2 bg-white/[0.03] p-3 ring-1 ring-inset ring-white/10">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/55">Visitas por día (últimos 14)</p>
          <Visitas visitas={datos.visitas.slice(0, 14)} />
        </section>
        <section className="flex flex-col gap-2 bg-white/[0.03] p-3 ring-1 ring-inset ring-white/10">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/55">Intentaron entrar y fallaron (24 h)</p>
          {datos.fallidos.length === 0 ? (
            <p className="text-[12.5px] text-white/45">Nadie.</p>
          ) : (
            <ul className="flex flex-col gap-1 text-[12.5px]">
              {datos.fallidos.map((f) => (
                <li key={f.correo} className="flex justify-between gap-2">
                  <span className="truncate">{f.correo}</span>
                  <span className="shrink-0 text-white/45">
                    {f.tieneCuenta ? 'contraseña errada' : 'sin cuenta'} · {f.veces}× · {hace(f.ultima, ahora)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="flex flex-col gap-2 bg-white/[0.03] p-3 ring-1 ring-inset ring-white/10">
          <DarPaquete correo={correo} setCorreo={setCorreo} />
        </section>
        <section className="flex flex-col gap-2 bg-white/[0.03] p-3 ring-1 ring-inset ring-white/10">
          <Gustos socios={datos.cuentas.map((c) => ({ ...c, estado: c.estado }))} />
        </section>
      </div>
    </div>
  )
}

function Etiqueta({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className="px-1.5 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.08em]" style={{ color, background: `${color}1f` }}>
      {children}
    </span>
  )
}

/** Barras sencillas: una por día, la más alta llena la caja. */
function Visitas({ visitas }: { visitas: { dia: string; n: number }[] }) {
  if (visitas.length === 0) return <p className="text-[12.5px] text-white/45">Aún no hay visitas contadas.</p>
  const max = Math.max(1, ...visitas.map((v) => v.n))
  const dias = [...visitas].reverse()
  return (
    <div className="flex h-28 items-end gap-1">
      {dias.map((v) => (
        <div key={v.dia} className="flex flex-1 flex-col items-center gap-1" title={`${v.dia}: ${v.n} visitas`}>
          <span className="text-[10px] tabular-nums text-white/55">{v.n}</span>
          <div className="w-full bg-[#FFC23D]/80" style={{ height: `${Math.max(3, (v.n / max) * 72)}px` }} />
          <span className="text-[9.5px] tabular-nums text-white/40">{v.dia.slice(8)}</span>
        </div>
      ))}
    </div>
  )
}
