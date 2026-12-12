/*
 * El Club Flemin del lado de la web: quién ha iniciado sesión, si su
 * suscripción está activa y qué modelos tienen archivos de impresión.
 *
 * Todo vive en el Worker de Cloudflare (worker/index.ts). En GitHub Pages no
 * hay Worker: `/api/club/config` falla, `disponible` queda en false y la web
 * esconde todo lo del Club.
 */
import { useSyncExternalStore } from 'react'
import type { Perfil } from '../../worker/perfil.ts'

const BASE = (import.meta.env.BASE_URL ?? '/').replace(/\/$/, '')
export const API = `${BASE}/api`

export type Suscripcion = { activa: boolean; vence: number | null; proveedor: string | null; estado: string | null }
export type UsuarioClub = { id: string; correo: string; nombre: string | null; admin: boolean }
export type ConfigClub = { precio: string; paypal: { clientId: string; planId: string } | null; paypalPaquetes?: string | null; whatsapp: string }

type Estado = {
  cargado: boolean
  disponible: boolean
  config: ConfigClub
  usuario: UsuarioClub | null
  suscripcion: Suscripcion | null
  modelos: Set<string>
  /** Paquetes comprados por esta cuenta. */
  paquetes: Set<string>
  panel: boolean
  pestana: PestanaClub
  /** El STL que eligió de regalo al registrarse (lo puede bajar aunque no tenga el Club). */
  regalo: { modelo: string; fecha: number } | null
  /** El panel "Mi cuenta" a pantalla completa. */
  miPanel: boolean
  /** Recién registrado: el panel abre con la bienvenida y el regalo. */
  bienvenida: boolean
  /** Lo que respondió «Entrar con Encaja» al volver: [salió bien, mensaje]. */
  avisoEncaja: [boolean, string] | null
}

export type PestanaClub = 'info' | 'cuenta'
/** Lo que se enseña aunque el servidor no responda (GitHub Pages o antes de cargar). */
export const PRECIO_CLUB = '9.99'
const CONFIG_BASE: ConfigClub = { precio: PRECIO_CLUB, paypal: null, whatsapp: '593979523040' }

let estado: Estado = { cargado: false, disponible: false, config: CONFIG_BASE, usuario: null, suscripcion: null, modelos: new Set(), paquetes: new Set(), panel: false, pestana: 'info', regalo: null, miPanel: false, bienvenida: false, avisoEncaja: null }
const oyentes = new Set<() => void>()
const cambiar = (parcial: Partial<Estado>) => {
  estado = { ...estado, ...parcial }
  oyentes.forEach((f) => f())
}

export const useClub = () =>
  useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    () => estado,
  )

/** Abre el Club. Sin pestaña: la explicación para quien no es socio, su cuenta para quien sí. */
export const abrirClub = (pestana?: PestanaClub) =>
  cambiar({ panel: true, pestana: pestana ?? (estado.suscripcion?.activa ? 'cuenta' : 'info') })
export const verPestana = (pestana: PestanaClub) => cambiar({ pestana })
export const cerrarClub = () => cambiar({ panel: false })

/** El panel de cada usuario: sin sesión abre el registro gratis del Club. */
export const abrirPanel = () => (estado.usuario ? cambiar({ miPanel: true, panel: false }) : cambiar({ panel: true, pestana: 'cuenta' }))
export const cerrarPanel = () => {
  cambiar({ miPanel: false, bienvenida: false })
  if (location.hash === '#mi-panel') history.replaceState(null, '', location.pathname + location.search)
}

export async function pedir<T>(ruta: string, cuerpo?: unknown): Promise<T> {
  const r = await fetch(`${API}${ruta}`, {
    method: cuerpo === undefined ? 'GET' : 'POST',
    headers: cuerpo === undefined ? undefined : { 'content-type': 'application/json' },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    credentials: 'same-origin',
  })
  const tipo = r.headers.get('content-type') ?? ''
  const datos = tipo.includes('json') ? await r.json() : null
  if (!r.ok || !datos) throw new Error(datos?.error ?? `Error ${r.status}`)
  return datos as T
}

/** Vuelve a preguntar quién soy (tras entrar, salir o pagar). */
export async function refrescarUsuario() {
  try {
    const yo = await pedir<{ usuario: UsuarioClub | null; suscripcion?: Suscripcion; paquetes?: string[]; regalo?: { modelo: string; fecha: number } | null }>('/yo')
    cambiar({ usuario: yo.usuario, suscripcion: yo.suscripcion ?? null, paquetes: new Set(yo.paquetes ?? []), regalo: yo.regalo ?? null })
    if (!yo.usuario) cambiar({ miPanel: false })
  } catch {
    cambiar({ usuario: null, suscripcion: null, paquetes: new Set(), regalo: null, miPanel: false })
  }
}

let inicio: Promise<void> | null = null
/** Pregunta una sola vez por el Club; las demás llamadas esperan a esa misma respuesta. */
export const iniciarClub = () => (inicio ??= cargarClub())
async function cargarClub() {
  try {
    const config = await pedir<ConfigClub>('/club/config')
    cambiar({ config, disponible: true })
    contarVisita()
    await Promise.all([
      refrescarUsuario(),
      pedir<{ modelos: string[] }>('/club/modelos')
        .then((m) => cambiar({ modelos: new Set(m.modelos) }))
        .catch(() => {}),
    ])
    leerAvisoEncaja()
  } catch {
    cambiar({ disponible: false, config: CONFIG_BASE })
  } finally {
    cambiar({ cargado: true })
  }
}

/* ── «Entrar con Encaja» (worker/encaja.ts) ─────────────────────── */
export const ENTRAR_CON_ENCAJA = `${API}/encaja/inicio`
const AVISOS_ENCAJA: Record<string, [boolean, string]> = {
  ok: [true, 'Entraste con tu cuenta de Encaja.'],
  nueva: [true, 'Listo: creamos tu cuenta del Club con tu cuenta de Encaja.'],
  vinculada: [true, 'Listo: tu cuenta del Club quedó vinculada con tu cuenta de Encaja.'],
  existe: [false, 'Ya tienes una cuenta del Club con ese correo. Entra con tu contraseña y luego toca «Vincular con Encaja».'],
  cancelado: [false, 'Cancelaste la entrada con Encaja.'],
  vencido: [false, 'La entrada con Encaja venció. Inténtalo otra vez.'],
  fallo: [false, 'Encaja no confirmó la entrada. Inténtalo otra vez.'],
  'otra-cuenta': [false, 'Esa cuenta de Encaja ya está vinculada con otra cuenta del Club.'],
}
function leerAvisoEncaja() {
  const q = new URLSearchParams(location.search)
  const a = q.get('encaja')
  if (!a) return
  q.delete('encaja')
  history.replaceState(null, '', location.pathname + (q.size ? `?${q}` : '') + location.hash)
  cambiar({ avisoEncaja: AVISOS_ENCAJA[a] ?? AVISOS_ENCAJA.fallo, panel: true, pestana: 'cuenta' })
}

export const entrar = (correo: string, clave: string) => pedir('/entrar', { correo, clave }).then(refrescarUsuario)
/** Al crear la cuenta se abre su panel con la bienvenida y el STL de regalo. */
export const crearCuenta = (datos: { correo: string; clave: string; nombre: string; perfil: Perfil }) =>
  pedir('/registro', datos)
    .then(refrescarUsuario)
    .then(() => cambiar({ panel: false, miPanel: true, bienvenida: true }))
export const salir = () => pedir('/salir', {}).then(refrescarUsuario)
export const confirmarPayPal = (subscriptionID: string) => pedir('/paypal/confirmar', { subscriptionID }).then(refrescarUsuario)

export type ArchivoClub = { nombre: string; tamano: number }
export const archivosDe = (id: string) => pedir<{ archivos: ArchivoClub[] }>(`/archivos/${encodeURIComponent(id)}`).then((r) => r.archivos)
export const enlaceDescarga = (id: string, nombre: string) => `${API}/descargar/${encodeURIComponent(id)}/${encodeURIComponent(nombre)}`

/* ── Paquetes de descarga ─────────────────────────────────────── */
export const archivosPaquete = (id: string) => pedir<{ archivos: ArchivoClub[] }>(`/paquetes/${encodeURIComponent(id)}/archivos`).then((r) => r.archivos)
export const enlacePaquete = (id: string, nombre: string) => `${API}/paquetes/${encodeURIComponent(id)}/descargar/${encodeURIComponent(nombre)}`
export const ordenPaquete = (id: string) => pedir<{ id: string }>(`/paquetes/${encodeURIComponent(id)}/paypal/orden`, {}).then((r) => r.id)
export const capturarPaquete = (id: string, orderID: string) => pedir(`/paquetes/${encodeURIComponent(id)}/paypal/capturar`, { orderID }).then(refrescarUsuario)
/** ¿Puede bajar este paquete? Lo compró o tiene el Club activo. */
export const tienePaquete = (e: { paquetes: Set<string>; suscripcion: Suscripcion | null }, id: string) => e.paquetes.has(id) || !!e.suscripcion?.activa

export const fecha = (ms: number) => new Date(ms).toLocaleDateString('es-EC', { day: 'numeric', month: 'long', year: 'numeric' })
export const megas = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)

/* ── Panel de cada usuario ────────────────────────────────────── */
export type TipoNovedad = 'promo' | 'combo' | 'stl'
export type Novedad = {
  id: string
  tipo: TipoNovedad
  titulo: string
  texto: string | null
  precio: string | null
  antes: string | null
  enlace: string | null
  modelos: string[]
  creado: number
  vence: number | null
}
export type DatosPanel = {
  descargas: { tipo: 'modelo' | 'paquete'; id: string; archivo: string; fecha: number }[]
  totalDescargas: number
  compras: { paquete: string; fecha: number }[]
  regalo: { modelo: string; fecha: number } | null
  opcionesRegalo: string[]
  novedades: Novedad[]
  nuevos: { id: string; fecha: number }[]
  visto: number | null
}
export const datosPanel = () => pedir<DatosPanel>('/panel')
export const elegirRegalo = (modelo: string) => pedir('/regalo', { modelo }).then(refrescarUsuario)
export const publicarNovedad = (n: Record<string, unknown>) => pedir<{ id: string }>('/admin/novedad', n)
export const borrarNovedad = (id: string) => pedir('/admin/novedad/borrar', { id })
/** ¿Puede bajar los archivos de este modelo? Con el Club, todos; sin él, su regalo. */
export const puedeBajar = (e: { suscripcion: Suscripcion | null; regalo: { modelo: string } | null }, id: string) => !!e.suscripcion?.activa || e.regalo?.modelo === id

/* ── Panel de control del administrador ───────────────────────── */

/** Una visita por navegador y día, sin datos de quién (para el panel de control). */
function contarVisita() {
  try {
    const hoy = new Date().toISOString().slice(0, 10)
    if (localStorage.getItem('visita-dia') === hoy) return
    localStorage.setItem('visita-dia', hoy)
  } catch {
    /* sin almacenamiento: se cuenta igual */
  }
  pedir('/visita', {}).catch(() => {})
}

/** Pulsó "pagar" (Club o un paquete): queda apuntado como interesado en el panel de control. */
export const avisarSolicitud = (tipo: 'club' | `paquete:${string}`, medio: 'transferencia' | 'paypal') => {
  if (estado.usuario) pedir('/solicitud', { tipo, medio }).catch(() => {})
}
