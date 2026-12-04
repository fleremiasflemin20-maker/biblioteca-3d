import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import {
  ArrowRight,
  Bell,
  Box,
  Crown,
  Download,
  Gift,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react'
import {
  abrirClub,
  archivosDe,
  borrarNovedad,
  cerrarPanel,
  datosPanel,
  elegirRegalo,
  enlaceDescarga,
  enlacePaquete,
  fecha,
  megas,
  publicarNovedad,
  puedeBajar,
  salir,
  tienePaquete,
  useClub,
  type ArchivoClub,
  type DatosPanel,
  type Novedad,
  type TipoNovedad,
} from '../lib/club'
import { CATALOGO, rutaPortada } from '../lib/catalogo'
import { PAQUETES } from './Paquetes'
import { Admin, CambiarClave } from './Club'

/**
 * Mi panel: el mismo tablero para cada usuario, con sus propios datos. Sus
 * descargas, sus compras, su STL de regalo y lo nuevo de la Biblioteca
 * (promociones, STL y combos). Los datos salen de GET /api/panel.
 */

type Seccion = 'inicio' | 'descargas' | 'compras' | 'novedades' | 'cuenta'
const BASE = (import.meta.env.BASE_URL ?? '/').replace(/\/$/, '')
const POR_ID = new Map(CATALOGO.map((m) => [m.id, m]))
const nombreModelo = (id: string) => POR_ID.get(id)?.nombre ?? id
const portadaDe = (id: string) => {
  const m = POR_ID.get(id)
  return m ? rutaPortada(m) : undefined
}
const paqueteDe = (id: string) => PAQUETES.find((p) => p.id === id)
const hace = (ms: number) => {
  const d = Math.floor((Date.now() - ms) / 86_400_000)
  return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : d < 30 ? `hace ${d} días` : fecha(ms)
}

const campo = 'w-full bg-white/[0.06] px-3.5 py-2.5 font-chakra text-[14px] text-white outline-none ring-1 ring-inset ring-white/15 transition placeholder:text-white/35 focus:ring-[#FFC23D]/70'

export function MiPanel({ onFicha }: { onFicha: (id: string) => void }) {
  const club = useClub()
  const [seccion, setSeccion] = useState<Seccion>('inicio')
  const [datos, setDatos] = useState<DatosPanel | null>(null)
  const [error, setError] = useState('')
  const abierto = club.miPanel && !!club.usuario

  const cargar = useCallback(() => {
    datosPanel()
      .then((d) => {
        setDatos(d)
        setError('')
      })
      .catch((e: Error) => setError(e.message))
  }, [])

  useEffect(() => {
    if (!abierto) return
    cargar()
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && cerrarPanel()
    window.addEventListener('keydown', tecla)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', tecla)
      document.body.style.overflow = ''
    }
  }, [abierto, cargar])

  if (!abierto || !club.usuario) return null
  const u = club.usuario
  const socio = !!club.suscripcion?.activa
  const visto = datos?.visto ?? 0
  const nuevasNovedades = datos ? datos.novedades.filter((n) => n.creado > visto).length + datos.nuevos.filter((n) => n.fecha > visto).length : 0
  const iniciales = (u.nombre ?? u.correo)
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')

  const nav: { id: Seccion; nombre: string; Icono: typeof Box; n?: number }[] = [
    { id: 'inicio', nombre: 'Resumen', Icono: LayoutDashboard },
    { id: 'descargas', nombre: 'Mis descargas', Icono: Download, n: datos?.totalDescargas },
    { id: 'compras', nombre: 'Mis compras', Icono: ShoppingBag, n: (datos?.compras.length ?? 0) + (socio ? 1 : 0) || undefined },
    { id: 'novedades', nombre: 'Novedades', Icono: Bell, n: nuevasNovedades || undefined },
    { id: 'cuenta', nombre: 'Mi cuenta', Icono: Settings },
  ]
  const irFicha = (id: string) => {
    cerrarPanel()
    onFicha(id)
  }

  return (
    <div className="mi-panel fixed inset-0 z-[66] flex flex-col overflow-hidden bg-[#0a0716] text-white" role="dialog" aria-modal aria-label="Mi panel">
      <div aria-hidden className="mi-panel-fondo pointer-events-none absolute inset-0" />

      {/* Barra superior */}
      <header className="relative flex items-center gap-3 border-b border-white/10 bg-[#0a0716]/70 px-4 py-3 backdrop-blur-xl md:px-6">
        <span className="hexagono grid h-10 w-11 shrink-0 place-items-center bg-gradient-to-br from-[#FFC23D] via-[#FF6A13] to-[#FF2D8A] font-flemin text-[15px] text-[#1a1033]">{iniciales || 'F'}</span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="font-chakra text-[10.5px] font-bold uppercase tracking-[0.32em] text-[#FFC23D]">Biblioteca Flemin 3D</p>
          <p className="truncate font-flemin text-[19px]">Mi panel</p>
        </div>
        <span className={`hidden items-center gap-1.5 px-3 py-1.5 font-chakra text-[11px] font-bold uppercase tracking-[0.16em] ring-1 ring-inset sm:flex ${socio ? 'bg-[#3BE0A0]/12 text-[#3BE0A0] ring-[#3BE0A0]/40' : 'bg-white/[0.05] text-white/70 ring-white/15'}`}>
          {socio ? <Crown size={13} /> : <ShieldCheck size={13} />} {socio ? 'Socio del Club' : 'Cuenta gratis'}
        </span>
        <button type="button" onClick={cerrarPanel} aria-label="Cerrar mi panel" className="grid h-10 w-10 shrink-0 place-items-center bg-white/10 transition hover:bg-white/20">
          <X size={19} />
        </button>
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Navegación: lateral en escritorio, pestañas deslizables en el móvil */}
        <nav className="sin-barra flex shrink-0 gap-1 overflow-x-auto border-b border-white/10 bg-black/20 p-2 lg:w-64 lg:flex-col lg:overflow-visible lg:border-b-0 lg:border-r lg:p-4">
          <div className="mb-3 hidden flex-col gap-1 border-b border-white/10 pb-4 lg:flex">
            <p className="font-flemin text-[22px] leading-tight">Hola, {(u.nombre ?? '').split(' ')[0] || 'creador'}</p>
            <p className="truncate text-[12.5px] text-white/50">{u.correo}</p>
          </div>
          {nav.map(({ id, nombre, Icono, n }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSeccion(id)}
              aria-current={seccion === id}
              className={`nav-panel flex shrink-0 items-center gap-2.5 px-3.5 py-2.5 text-left font-chakra text-[12.5px] font-bold uppercase tracking-[0.12em] transition lg:w-full ${
                seccion === id ? 'bg-gradient-to-r from-[#FF6A13]/30 via-[#FF2D8A]/15 to-transparent text-white ring-1 ring-inset ring-[#FFC23D]/50' : 'text-white/55 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <Icono size={16} className={seccion === id ? 'text-[#FFC23D]' : ''} />
              <span className="flex-1 whitespace-nowrap">{nombre}</span>
              {!!n && <span className={`min-w-[22px] px-1.5 py-0.5 text-center text-[10.5px] tabular-nums ${id === 'novedades' ? 'bg-[#FF2D8A] text-white' : 'bg-white/12 text-white/80'}`}>{n}</span>}
            </button>
          ))}
          <button type="button" onClick={() => salir()} className="hidden items-center gap-2 px-3.5 py-2.5 font-chakra text-[12px] uppercase tracking-[0.14em] text-white/40 transition hover:text-white lg:mt-auto lg:flex">
            <LogOut size={15} /> Cerrar sesión
          </button>
        </nav>

        <main className="sin-barra relative min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
          <div className="mx-auto flex min-w-0 max-w-[1180px] flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
            {error && <p className="bg-[#FF5A4A]/15 px-4 py-3 text-[13.5px] text-[#FF9A8B] ring-1 ring-inset ring-[#FF5A4A]/40">{error}</p>}
            {!datos && !error && <Cargando />}
            {datos && seccion === 'inicio' && <Resumen datos={datos} socio={socio} ir={setSeccion} irFicha={irFicha} recargar={cargar} />}
            {datos && seccion === 'descargas' && <Descargas datos={datos} irFicha={irFicha} />}
            {datos && seccion === 'compras' && <Compras datos={datos} socio={socio} />}
            {datos && seccion === 'novedades' && <Novedades datos={datos} irFicha={irFicha} recargar={cargar} />}
            {seccion === 'cuenta' && <Cuenta />}
          </div>
        </main>
      </div>
    </div>
  )
}

function Cargando() {
  return (
    <div className="grid gap-4 md:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-28 animate-pulse bg-white/[0.05]" />
      ))}
    </div>
  )
}

function Titulo({ sup, children, accion }: { sup: string; children: ReactNode; accion?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="font-chakra text-[10.5px] font-bold uppercase tracking-[0.34em] text-[#FFC23D]">{sup}</p>
        <h2 className="mt-1 font-flemin text-[clamp(1.5rem,3vw,2.1rem)] leading-none">{children}</h2>
      </div>
      {accion}
    </div>
  )
}

function Vacio({ Icono, titulo, texto, children }: { Icono: typeof Box; titulo: string; texto: string; children?: ReactNode }) {
  return (
    <div className="tarjeta-panel flex flex-col items-center gap-2 px-6 py-10 text-center">
      <span className="hexagono grid h-14 w-16 place-items-center bg-white/[0.06] text-white/50">
        <Icono size={24} />
      </span>
      <p className="mt-1 font-chakra text-[14px] font-bold uppercase tracking-[0.14em]">{titulo}</p>
      <p className="max-w-md text-[13.5px] leading-relaxed text-white/55">{texto}</p>
      {children}
    </div>
  )
}

function Miniatura({ id, tam = 'h-14 w-14' }: { id: string; tam?: string }) {
  const p = portadaDe(id)
  return (
    <span className={`${tam} grid shrink-0 place-items-center overflow-hidden bg-gradient-to-br from-white/[0.08] to-white/[0.02] ring-1 ring-inset ring-white/10`}>
      {p ? <img src={p} alt="" loading="lazy" className="h-full w-full object-contain p-1" /> : <Box size={20} className="text-white/35" />}
    </span>
  )
}

/* ── Resumen ─────────────────────────────────────────────────── */

function Resumen({ datos, socio, ir, irFicha, recargar }: { datos: DatosPanel; socio: boolean; ir: (s: Seccion) => void; irFicha: (id: string) => void; recargar: () => void }) {
  const club = useClub()
  const visto = datos.visto ?? 0
  const lo_nuevo = useMemo(
    () =>
      [
        ...datos.novedades.map((n) => ({ clave: n.id, fecha: n.creado, n })),
        ...datos.nuevos.map((m) => ({ clave: `stl-${m.id}`, fecha: m.fecha, m })),
      ]
        .sort((a, b) => b.fecha - a.fecha)
        .slice(0, 4),
    [datos],
  )
  const fichas: { titulo: string; valor: ReactNode; detalle: string; Icono: typeof Box; color: string; ir?: Seccion }[] = [
    { titulo: 'Descargas', valor: datos.totalDescargas, detalle: datos.descargas[0] ? `Última ${hace(datos.descargas[0].fecha)}` : 'Aún ninguna', Icono: Download, color: '#2AC3FF', ir: 'descargas' },
    { titulo: 'Compras', valor: datos.compras.length + (socio ? 1 : 0), detalle: socio ? 'Club activo' : datos.compras.length === 1 ? '1 paquete' : `${datos.compras.length} paquetes`, Icono: ShoppingBag, color: '#FF2D8A', ir: 'compras' },
    { titulo: 'Novedades', valor: datos.novedades.length + datos.nuevos.length, detalle: 'Promos, STL y combos', Icono: Sparkles, color: '#8A3CFF', ir: 'novedades' },
    { titulo: 'Tu regalo', valor: datos.regalo ? '1' : '0', detalle: datos.regalo ? 'STL desbloqueado' : 'Por elegir', Icono: Gift, color: '#3BE0A0' },
  ]

  return (
    <>
      {club.bienvenida && (
        <div className="bienvenida-panel corte-sm entra relative overflow-hidden p-5 ring-1 ring-inset ring-[#FFC23D]/50">
          <p className="font-chakra text-[11px] font-bold uppercase tracking-[0.3em] text-[#FFC23D]">Cuenta creada</p>
          <p className="mt-1 font-flemin text-[clamp(1.4rem,3vw,2rem)] leading-tight">Bienvenido a la Biblioteca, {(club.usuario?.nombre ?? '').split(' ')[0]}</p>
          <p className="mt-1 max-w-2xl text-[14px] leading-relaxed text-white/75">
            Tu cuenta gratis incluye <b>1 STL de regalo</b> (elígelo aquí abajo) y este panel, donde ves las novedades y haces tus compras. Las demás descargas son del Club, que es <b>opcional</b>: te suscribes solo si quieres.
          </p>
        </div>
      )}

      {/* Estado de la cuenta */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] [&>*]:min-w-0">
        <div className="tarjeta-panel relative overflow-hidden p-5 md:p-6">
          <div aria-hidden className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#FF6A13]/25 blur-3xl" />
          <p className="relative font-chakra text-[10.5px] font-bold uppercase tracking-[0.34em] text-white/50">Tu plan</p>
          <p className="relative mt-2 font-flemin text-[clamp(1.7rem,3.6vw,2.6rem)] leading-none">
            {socio ? (
              <span className="bg-gradient-to-r from-[#FFE08A] to-[#FF8A2F] bg-clip-text text-transparent">Socio del Club</span>
            ) : (
              'Cuenta gratis'
            )}
          </p>
          <p className="relative mt-2 max-w-lg text-[14px] leading-relaxed text-white/65">
            {socio
              ? `Descargas ilimitadas de todos los STL, 3MF y paquetes hasta el ${fecha(club.suscripcion!.vence!)}.`
              : 'Incluye tu STL de regalo y este panel con novedades y compras. No incluye otras descargas: esas son del Club, opcional, si algún día lo quieres.'}
          </p>
          {!socio && (
            <button type="button" onClick={() => abrirClub('cuenta')} className="btn-juego btn-fuego relative mt-4 !px-5">
              <Crown size={16} /> Opcional: Club · {club.config.precio} USD/mes
            </button>
          )}
        </div>
        <Regalo datos={datos} irFicha={irFicha} recargar={recargar} />
      </div>

      {/* Números */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {fichas.map((f) => (
          <button
            key={f.titulo}
            type="button"
            disabled={!f.ir}
            onClick={() => f.ir && ir(f.ir)}
            className="tarjeta-panel ficha-num group relative overflow-hidden p-4 text-left transition enabled:hover:-translate-y-0.5"
            style={{ '--c': f.color } as CSSProperties}
          >
            <span className="flex items-center justify-between">
              <span className="font-chakra text-[10.5px] font-bold uppercase tracking-[0.24em] text-white/55">{f.titulo}</span>
              <f.Icono size={17} style={{ color: f.color }} />
            </span>
            <span className="mt-2 block font-flemin text-[34px] leading-none tabular-nums">{f.valor}</span>
            <span className="mt-1 block truncate text-[12px] text-white/50">{f.detalle}</span>
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: `linear-gradient(90deg, ${f.color}, transparent)` }} />
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <div className="tarjeta-panel flex flex-col gap-3 p-5">
          <div className="flex items-center justify-between">
            <p className="font-chakra text-[12px] font-bold uppercase tracking-[0.22em]">Lo nuevo para ti</p>
            <button type="button" onClick={() => ir('novedades')} className="flex items-center gap-1 font-chakra text-[11px] uppercase tracking-[0.16em] text-[#FFC23D] hover:underline">
              Ver todo <ArrowRight size={13} />
            </button>
          </div>
          {lo_nuevo.length === 0 && <p className="text-[13px] text-white/50">Pronto verás aquí promociones, STL nuevos y combos.</p>}
          {lo_nuevo.map((x) =>
            'n' in x && x.n ? (
              <FilaNovedad key={x.clave} n={x.n} nueva={x.n.creado > visto} onClick={() => ir('novedades')} />
            ) : 'm' in x && x.m ? (
              <button key={x.clave} type="button" onClick={() => irFicha(x.m.id)} className="flex items-center gap-3 bg-white/[0.03] p-2 text-left ring-1 ring-inset ring-white/[0.07] transition hover:bg-white/[0.07]">
                <Miniatura id={x.m.id} tam="h-12 w-12" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-chakra text-[10px] font-bold uppercase tracking-[0.2em] text-[#2AC3FF]">
                    STL nuevo {x.m.fecha > visto && <EtiquetaNuevo />}
                  </span>
                  <span className="block truncate text-[14px] font-semibold">{nombreModelo(x.m.id)}</span>
                </span>
                <span className="shrink-0 text-[11.5px] text-white/40">{hace(x.m.fecha)}</span>
              </button>
            ) : null,
          )}
        </div>
        <div className="tarjeta-panel flex flex-col gap-3 p-5">
          <div className="flex items-center justify-between">
            <p className="font-chakra text-[12px] font-bold uppercase tracking-[0.22em]">Descargas recientes</p>
            <button type="button" onClick={() => ir('descargas')} className="flex items-center gap-1 font-chakra text-[11px] uppercase tracking-[0.16em] text-[#FFC23D] hover:underline">
              Historial <ArrowRight size={13} />
            </button>
          </div>
          {datos.descargas.length === 0 && <p className="text-[13px] text-white/50">Cuando bajes un archivo, queda aquí para volver a bajarlo.</p>}
          {datos.descargas.slice(0, 4).map((d, i) => (
            <FilaDescarga key={`${d.id}-${d.archivo}-${i}`} d={d} irFicha={irFicha} />
          ))}
        </div>
      </div>
    </>
  )
}

const EtiquetaNuevo = () => <span className="bg-[#FF2D8A] px-1.5 py-px text-[9px] tracking-[0.14em] text-white">NUEVO</span>

/* ── STL de regalo ───────────────────────────────────────────── */

function Regalo({ datos, irFicha, recargar }: { datos: DatosPanel; irFicha: (id: string) => void; recargar: () => void }) {
  const [elegido, setElegido] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')
  const [archivos, setArchivos] = useState<ArchivoClub[] | null>(null)
  const regalo = datos.regalo

  useEffect(() => {
    if (!regalo) return
    archivosDe(regalo.modelo).then(setArchivos).catch(() => setArchivos([]))
  }, [regalo])

  async function confirmar() {
    if (!elegido) return
    setOcupado(true)
    setAviso('')
    try {
      await elegirRegalo(elegido)
      recargar()
    } catch (e) {
      setAviso((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="tarjeta-panel regalo-panel relative flex flex-col gap-3 overflow-hidden p-5">
      <p className="flex items-center gap-2 font-chakra text-[11px] font-bold uppercase tracking-[0.26em] text-[#3BE0A0]">
        <Gift size={15} /> {regalo ? 'Tu STL de regalo' : '1 STL gratis por registrarte'}
      </p>
      {regalo ? (
        <>
          <button type="button" onClick={() => irFicha(regalo.modelo)} className="flex items-center gap-3 text-left">
            <Miniatura id={regalo.modelo} tam="h-16 w-16" />
            <span className="min-w-0">
              <span className="block truncate font-flemin text-[19px] leading-tight">{nombreModelo(regalo.modelo)}</span>
              <span className="text-[12px] text-white/50">Es tuyo desde el {fecha(regalo.fecha)}</span>
            </span>
          </button>
          <ul className="flex flex-col gap-1.5">
            {(archivos ?? []).map((a) => (
              <li key={a.nombre}>
                <a href={enlaceDescarga(regalo.modelo, a.nombre)} download={a.nombre} className="flex items-center gap-2 bg-[#3BE0A0]/10 px-3 py-2 text-[13px] ring-1 ring-inset ring-[#3BE0A0]/30 transition hover:bg-[#3BE0A0]/20">
                  <Download size={14} className="shrink-0 text-[#3BE0A0]" />
                  <span className="min-w-0 flex-1 truncate">{a.nombre}</span>
                  <span className="font-mono text-[11px] text-white/45">{megas(a.tamano)}</span>
                </a>
              </li>
            ))}
            {archivos === null && <li className="h-9 animate-pulse bg-white/[0.05]" />}
          </ul>
        </>
      ) : datos.opcionesRegalo.length === 0 ? (
        <p className="text-[13.5px] leading-relaxed text-white/60">Estamos preparando los STL de regalo. En cuanto estén, los verás aquí para elegir el tuyo.</p>
      ) : (
        <>
          <p className="text-[13px] leading-snug text-white/60">Elige uno: se queda en tu cuenta para siempre y lo descargas cuando quieras.</p>
          <div className="sin-barra -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {datos.opcionesRegalo.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setElegido(id)}
                aria-pressed={elegido === id}
                className={`flex w-28 shrink-0 flex-col gap-1.5 p-1.5 text-left ring-1 ring-inset transition ${elegido === id ? 'bg-[#3BE0A0]/15 ring-[#3BE0A0]' : 'bg-white/[0.03] ring-white/10 hover:bg-white/[0.07]'}`}
              >
                <Miniatura id={id} tam="h-24 w-full" />
                <span className="line-clamp-2 text-[11.5px] font-semibold leading-tight">{nombreModelo(id)}</span>
              </button>
            ))}
          </div>
          {aviso && <p className="text-[12.5px] text-[#FF7A6B]">{aviso}</p>}
          <button type="button" disabled={!elegido || ocupado} onClick={confirmar} className="btn-juego btn-fuego disabled:opacity-50">
            <Gift size={15} /> {ocupado ? 'Guardando…' : elegido ? `Quiero «${nombreModelo(elegido)}»` : 'Elige tu regalo'}
          </button>
        </>
      )}
    </div>
  )
}

/* ── Descargas ───────────────────────────────────────────────── */

function FilaDescarga({ d, irFicha }: { d: DatosPanel['descargas'][number]; irFicha: (id: string) => void }) {
  const club = useClub()
  const esPaquete = d.tipo === 'paquete'
  const p = esPaquete ? paqueteDe(d.id) : null
  const puede = esPaquete ? tienePaquete(club, d.id) : puedeBajar(club, d.id)
  return (
    <div className="flex items-center gap-3 bg-white/[0.03] p-2 ring-1 ring-inset ring-white/[0.07]">
      {esPaquete ? (
        <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden ring-1 ring-inset ring-white/10">
          {p?.fotos[0] ? <img src={`${BASE}/${p.fotos[0]}`} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Package size={18} />}
        </span>
      ) : (
        <button type="button" onClick={() => irFicha(d.id)} aria-label={`Abrir ${nombreModelo(d.id)}`}>
          <Miniatura id={d.id} tam="h-12 w-12" />
        </button>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold">{esPaquete ? (p?.nombre ?? d.id) : nombreModelo(d.id)}</span>
        <span className="block truncate font-mono text-[11.5px] text-white/45">
          {d.archivo} · {hace(d.fecha)}
        </span>
      </span>
      {puede ? (
        <a href={esPaquete ? enlacePaquete(d.id, d.archivo) : enlaceDescarga(d.id, d.archivo)} download={d.archivo} title="Volver a descargar" className="grid h-10 w-10 shrink-0 place-items-center bg-[#2AC3FF]/12 text-[#2AC3FF] ring-1 ring-inset ring-[#2AC3FF]/35 transition hover:bg-[#2AC3FF]/25">
          <Download size={16} />
        </a>
      ) : (
        <span title="Activa el Club para volver a bajarlo" className="grid h-10 w-10 shrink-0 place-items-center bg-white/[0.04] text-white/35">
          <Lock size={15} />
        </span>
      )}
    </div>
  )
}

function Descargas({ datos, irFicha }: { datos: DatosPanel; irFicha: (id: string) => void }) {
  return (
    <>
      <Titulo sup={`${datos.totalDescargas} en total`}>Mis descargas</Titulo>
      {datos.descargas.length === 0 ? (
        <Vacio Icono={Download} titulo="Aún no descargas nada" texto="Abre un modelo con archivos del Club o tu STL de regalo y bájalo. Todo lo que descargues queda aquí." />
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {datos.descargas.map((d, i) => (
            <FilaDescarga key={`${d.id}-${d.archivo}-${i}`} d={d} irFicha={irFicha} />
          ))}
        </div>
      )}
    </>
  )
}

/* ── Compras ─────────────────────────────────────────────────── */

function Compras({ datos, socio }: { datos: DatosPanel; socio: boolean }) {
  const club = useClub()
  const irPaquetes = () => {
    cerrarPanel()
    setTimeout(() => (location.hash = '#paquetes'), 50)
  }
  return (
    <>
      <Titulo sup="Lo que es tuyo">Mis compras</Titulo>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <div className={`tarjeta-panel relative flex flex-col gap-2 overflow-hidden p-5 ${socio ? 'ring-[#3BE0A0]/40' : ''}`}>
          <p className="flex items-center gap-2 font-chakra text-[11px] font-bold uppercase tracking-[0.24em] text-[#FFC23D]">
            <Crown size={14} /> Club Flemin
          </p>
          <p className="font-flemin text-[22px] leading-tight">{socio ? 'Suscripción activa' : 'Sin suscripción'}</p>
          <p className="text-[13px] text-white/60">
            {socio
              ? `${club.suscripcion?.proveedor === 'paypal' ? 'Se renueva con PayPal' : 'Activada a mano'} · hasta el ${fecha(club.suscripcion!.vence!)}`
              : club.suscripcion?.vence
                ? `Venció el ${fecha(club.suscripcion.vence)}`
                : `${club.config.precio} USD al mes, descargas ilimitadas.`}
          </p>
          {!socio && (
            <button type="button" onClick={() => abrirClub('cuenta')} className="btn-juego btn-fuego mt-auto">
              <Crown size={15} /> Activar
            </button>
          )}
        </div>
        {datos.compras.map((c) => {
          const p = paqueteDe(c.paquete)
          return (
            <div key={c.paquete} className="tarjeta-panel relative flex flex-col overflow-hidden">
              {p?.fotos[0] && <img src={`${BASE}/${p.fotos[0]}`} alt="" loading="lazy" className="h-32 w-full object-cover" />}
              <div className="flex flex-1 flex-col gap-1 p-4">
                <p className="font-chakra text-[10.5px] font-bold uppercase tracking-[0.22em]" style={{ color: p?.color ?? '#FFC23D' }}>
                  Paquete · {p?.precio ?? ''} USD
                </p>
                <p className="font-flemin text-[19px] leading-tight">{p?.nombre ?? c.paquete}</p>
                <p className="text-[12.5px] text-white/50">Comprado el {fecha(c.fecha)}</p>
                <button type="button" onClick={irPaquetes} className="btn-juego mt-3">
                  <Download size={15} /> Descargar
                </button>
              </div>
            </div>
          )
        })}
      </div>
      {datos.compras.length === 0 && (
        <Vacio Icono={Package} titulo="Aún no compras paquetes" texto="Colecciones enteras de modelos en una sola descarga. Con el Club los bajas todos sin pagarlos aparte.">
          <button type="button" onClick={irPaquetes} className="btn-juego mt-2">
            <Package size={15} /> Ver paquetes
          </button>
        </Vacio>
      )}
    </>
  )
}

/* ── Novedades: promociones, STL nuevos y combos ─────────────── */

const TIPOS: { id: TipoNovedad; nombre: string; uno: string; Icono: typeof Box; color: string }[] = [
  { id: 'promo', nombre: 'Promociones', uno: 'Promoción', Icono: Tag, color: '#FF2D8A' },
  { id: 'stl', nombre: 'STL nuevos', uno: 'STL nuevo', Icono: Box, color: '#2AC3FF' },
  { id: 'combo', nombre: 'Combos', uno: 'Combo', Icono: Layers, color: '#FFC23D' },
]

function FilaNovedad({ n, nueva, onClick }: { n: Novedad; nueva: boolean; onClick: () => void }) {
  const t = TIPOS.find((x) => x.id === n.tipo)!
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-3 bg-white/[0.03] p-2 text-left ring-1 ring-inset ring-white/[0.07] transition hover:bg-white/[0.07]">
      {n.modelos[0] ? (
        <Miniatura id={n.modelos[0]} tam="h-12 w-12" />
      ) : (
        <span className="grid h-12 w-12 shrink-0 place-items-center" style={{ background: `${t.color}22`, color: t.color }}>
          <t.Icono size={19} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-chakra text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: t.color }}>
          {t.uno} {nueva && <EtiquetaNuevo />}
        </span>
        <span className="block truncate text-[14px] font-semibold">{n.titulo}</span>
      </span>
      {n.precio && <span className="shrink-0 font-flemin text-[17px] text-[#FFC23D]">${n.precio}</span>}
    </button>
  )
}

function Novedades({ datos, irFicha, recargar }: { datos: DatosPanel; irFicha: (id: string) => void; recargar: () => void }) {
  const club = useClub()
  const [tipo, setTipo] = useState<TipoNovedad>('promo')
  const visto = datos.visto ?? 0
  const lista = datos.novedades.filter((n) => n.tipo === tipo)
  const cuenta = (t: TipoNovedad) => datos.novedades.filter((n) => n.tipo === t).length + (t === 'stl' ? datos.nuevos.length : 0)
  const pedirla = (n: Novedad) =>
    n.enlace ??
    `https://wa.me/${club.config.whatsapp}?text=${encodeURIComponent(`Hola, quiero ${n.tipo === 'combo' ? 'el combo' : 'la promoción'} «${n.titulo}»${n.precio ? ` (${n.precio} USD)` : ''}. Mi cuenta es ${club.usuario?.correo ?? ''}`)}`

  return (
    <>
      <Titulo sup="Se actualiza cada semana">Novedades</Titulo>
      <div className="grid grid-cols-3 gap-1 bg-black/25 p-1 ring-1 ring-inset ring-white/10 sm:w-fit">
        {TIPOS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTipo(t.id)}
            aria-pressed={tipo === t.id}
            className={`flex items-center justify-center gap-2 px-3 py-2.5 font-chakra text-[11.5px] font-bold uppercase tracking-[0.12em] transition sm:px-5 ${tipo === t.id ? 'bg-white/12 text-white' : 'text-white/50 hover:text-white'}`}
          >
            <t.Icono size={15} style={{ color: tipo === t.id ? t.color : undefined }} /> <span className="hidden sm:inline">{t.nombre}</span>
            <span className="sm:hidden">{t.nombre.split(' ')[0]}</span>
            <span className="text-[10.5px] tabular-nums text-white/45">{cuenta(t.id)}</span>
          </button>
        ))}
      </div>

      {club.usuario?.admin && <PublicarNovedad tipo={tipo} alPublicar={recargar} />}

      {tipo === 'stl' && datos.nuevos.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {datos.nuevos.map((m) => (
            <button key={m.id} type="button" onClick={() => irFicha(m.id)} className="tarjeta-panel group relative flex flex-col overflow-hidden text-left">
              <span className="relative grid aspect-square place-items-center bg-[radial-gradient(circle_at_50%_40%,rgba(42,195,255,0.18),transparent_65%)]">
                {portadaDe(m.id) ? <img src={portadaDe(m.id)} alt="" loading="lazy" className="h-full w-full object-contain p-3 transition duration-500 group-hover:scale-105" /> : <Box size={30} className="text-white/30" />}
                {m.fecha > visto && (
                  <span className="absolute left-2 top-2">
                    <EtiquetaNuevo />
                  </span>
                )}
              </span>
              <span className="border-t border-white/10 p-3">
                <span className="block truncate text-[13.5px] font-semibold">{nombreModelo(m.id)}</span>
                <span className="text-[11.5px] text-white/45">En el Club {hace(m.fecha)}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {lista.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {lista.map((n) => (
            <TarjetaNovedad key={n.id} n={n} nueva={n.creado > visto} enlace={pedirla(n)} irFicha={irFicha} admin={!!club.usuario?.admin} alBorrar={recargar} />
          ))}
        </div>
      )}

      {lista.length === 0 && !(tipo === 'stl' && datos.nuevos.length > 0) && (
        <Vacio
          Icono={TIPOS.find((t) => t.id === tipo)!.Icono}
          titulo={tipo === 'promo' ? 'Sin promociones por ahora' : tipo === 'combo' ? 'Sin combos por ahora' : 'Sin STL nuevos por ahora'}
          texto="Cuando publiquemos algo nuevo lo verás aquí primero, marcado como NUEVO."
        />
      )}
    </>
  )
}

function TarjetaNovedad({ n, nueva, enlace, irFicha, admin, alBorrar }: { n: Novedad; nueva: boolean; enlace: string; irFicha: (id: string) => void; admin: boolean; alBorrar: () => void }) {
  const t = TIPOS.find((x) => x.id === n.tipo)!
  const ahorro = n.precio && n.antes && Number(n.antes) > Number(n.precio) ? Math.round((1 - Number(n.precio) / Number(n.antes)) * 100) : 0
  return (
    <div className="tarjeta-panel novedad-panel relative flex flex-col overflow-hidden" style={{ '--c': t.color } as CSSProperties}>
      {n.modelos.length > 0 && (
        <div className={`grid gap-px bg-white/10 ${n.modelos.length === 1 ? 'grid-cols-1' : n.modelos.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
          {n.modelos.slice(0, 3).map((id, i) => (
            <button key={id} type="button" onClick={() => irFicha(id)} className="relative grid h-36 place-items-center overflow-hidden bg-[#100b1e]" title={nombreModelo(id)}>
              {portadaDe(id) ? <img src={portadaDe(id)} alt={nombreModelo(id)} loading="lazy" className="h-full w-full object-contain p-2" /> : <Box size={24} className="text-white/30" />}
              {i === 2 && n.modelos.length > 3 && <span className="absolute inset-0 grid place-items-center bg-black/60 font-flemin text-2xl">+{n.modelos.length - 2}</span>}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className={`flex items-center gap-2 ${admin ? 'pr-9' : ''}`}>
          <span className="flex items-center gap-1.5 font-chakra text-[10.5px] font-bold uppercase tracking-[0.22em]" style={{ color: t.color }}>
            <t.Icono size={13} /> {t.uno}
          </span>
          {nueva && <EtiquetaNuevo />}
          {ahorro > 0 && <span className="ml-auto bg-[#3BE0A0] px-2 py-0.5 font-chakra text-[10.5px] font-bold text-[#0a0716]">-{ahorro}%</span>}
        </div>
        <p className="font-flemin text-[22px] leading-tight">{n.titulo}</p>
        {n.texto && <p className="text-[13.5px] leading-relaxed text-white/65">{n.texto}</p>}
        {n.modelos.length > 0 && <p className="text-[12px] text-white/45">{n.modelos.map(nombreModelo).join(' · ')}</p>}
        <div className="mt-auto flex flex-wrap items-end gap-3 pt-2">
          {n.precio && (
            <p className="font-flemin text-[30px] leading-none text-[#FFC23D]">
              ${n.precio}
              {n.antes && <span className="ml-2 font-chakra text-[14px] text-white/40 line-through">${n.antes}</span>}
            </p>
          )}
          <a href={enlace} target="_blank" rel="noreferrer" className="btn-juego btn-fuego ml-auto !px-4">
            {n.enlace ? <ArrowRight size={15} /> : <MessageCircle size={15} />} {n.tipo === 'stl' ? 'Ver' : 'Lo quiero'}
          </a>
        </div>
        {n.vence && <p className="text-[11.5px] text-white/40">Válido hasta el {fecha(n.vence)}</p>}
        {admin && (
          <button
            type="button"
            onClick={() => borrarNovedad(n.id).then(alBorrar)}
            className="absolute right-2 top-2 grid h-8 w-8 place-items-center bg-black/60 text-white/60 hover:text-[#FF7A6B]"
            title="Quitar esta novedad"
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </div>
  )
}

/** Solo el administrador: publica una promoción, un combo o un aviso de STL nuevo para todos. */
function PublicarNovedad({ tipo, alPublicar }: { tipo: TipoNovedad; alPublicar: () => void }) {
  const [abierto, setAbierto] = useState(false)
  const [f, setF] = useState({ titulo: '', texto: '', precio: '', antes: '', enlace: '', dias: '', modelos: [] as string[] })
  const [busca, setBusca] = useState('')
  const [aviso, setAviso] = useState('')
  const sugeridos = busca.trim().length > 1 ? CATALOGO.filter((m) => m.nombre.toLowerCase().includes(busca.toLowerCase()) && !f.modelos.includes(m.id)).slice(0, 6) : []
  const nombre = TIPOS.find((t) => t.id === tipo)!.nombre.toLowerCase()

  async function publicar(e: React.FormEvent) {
    e.preventDefault()
    setAviso('')
    try {
      await publicarNovedad({ tipo, ...f, dias: Number(f.dias) || 0 })
      setF({ titulo: '', texto: '', precio: '', antes: '', enlace: '', dias: '', modelos: [] })
      setAbierto(false)
      alPublicar()
    } catch (err) {
      setAviso((err as Error).message)
    }
  }

  if (!abierto)
    return (
      <button type="button" onClick={() => setAbierto(true)} className="flex items-center gap-2 self-start border border-dashed border-[#FFC23D]/50 px-4 py-2.5 font-chakra text-[12px] font-bold uppercase tracking-[0.14em] text-[#FFC23D] hover:bg-[#FFC23D]/10">
        <Plus size={15} /> Publicar en {nombre} (administrador)
      </button>
    )
  return (
    <form onSubmit={publicar} className="tarjeta-panel flex flex-col gap-2.5 p-5 ring-[#FFC23D]/40">
      <p className="font-chakra text-[12px] font-bold uppercase tracking-[0.2em] text-[#FFC23D]">Publicar en {nombre} · lo verán todos los usuarios</p>
      <input required maxLength={80} placeholder="Título (ej.: Combo Saiyajin x3)" value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} className={campo} />
      <textarea maxLength={400} rows={2} placeholder="Descripción corta" value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} className={campo} />
      <div className="grid grid-cols-3 gap-2">
        <input inputMode="decimal" placeholder="Precio USD" value={f.precio} onChange={(e) => setF({ ...f, precio: e.target.value })} className={campo} />
        <input inputMode="decimal" placeholder="Antes USD" value={f.antes} onChange={(e) => setF({ ...f, antes: e.target.value })} className={campo} />
        <input inputMode="numeric" placeholder="Días (vacío = sin fin)" value={f.dias} onChange={(e) => setF({ ...f, dias: e.target.value })} className={campo} />
      </div>
      <input type="url" placeholder="Enlace https:// (vacío = botón de WhatsApp)" value={f.enlace} onChange={(e) => setF({ ...f, enlace: e.target.value })} className={campo} />
      <div className="relative">
        <input placeholder="Añadir modelos del catálogo (escribe un nombre)" value={busca} onChange={(e) => setBusca(e.target.value)} className={campo} />
        {sugeridos.length > 0 && (
          <ul className="absolute inset-x-0 top-full z-10 bg-[#1a1330] ring-1 ring-white/15">
            {sugeridos.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => (setF({ ...f, modelos: [...f.modelos, m.id] }), setBusca(''))} className="w-full px-3 py-2 text-left text-[13px] hover:bg-white/10">
                  {m.nombre}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {f.modelos.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {f.modelos.map((id) => (
            <button key={id} type="button" onClick={() => setF({ ...f, modelos: f.modelos.filter((x) => x !== id) })} className="flex items-center gap-1 bg-white/10 px-2 py-1 text-[12px] hover:bg-white/20">
              {nombreModelo(id)} <X size={12} />
            </button>
          ))}
        </div>
      )}
      {aviso && <p className="text-[13px] text-[#FF7A6B]">{aviso}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn-juego btn-fuego flex-1">
          Publicar
        </button>
        <button type="button" onClick={() => setAbierto(false)} className="btn-juego">
          Cancelar
        </button>
      </div>
    </form>
  )
}

/* ── Cuenta ──────────────────────────────────────────────────── */

function Cuenta() {
  const club = useClub()
  const u = club.usuario!
  return (
    <>
      <Titulo sup="Tus datos">Mi cuenta</Titulo>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="tarjeta-panel flex flex-col gap-3 p-5">
          <div>
            <p className="font-chakra text-[10.5px] font-bold uppercase tracking-[0.24em] text-white/45">Nombre</p>
            <p className="text-[16px] font-semibold">{u.nombre ?? '—'}</p>
          </div>
          <div>
            <p className="font-chakra text-[10.5px] font-bold uppercase tracking-[0.24em] text-white/45">Correo</p>
            <p className="text-[16px] font-semibold">{u.correo}</p>
          </div>
          <CambiarClave />
          <button type="button" onClick={() => salir()} className="btn-juego mt-1">
            <LogOut size={15} /> Cerrar sesión
          </button>
        </div>
        {u.admin && (
          <div className="tarjeta-panel p-5">
            <Admin />
          </div>
        )}
      </div>
    </>
  )
}
