/*
 * «Entrar con Encaja»: la cuenta única de Encaja Lab en el Club Flemin.
 *
 *   GET /api/encaja/inicio   manda a encajalab.com/conectar con un reto PKCE
 *   GET /api/encaja/vuelta   canjea el código de un solo uso y abre la sesión del Club
 *
 * Es como OAuth 2.1 con PKCE: no hay secretos compartidos y Encaja nunca ve la
 * base de datos del Club (ni el Club la de Encaja). Regla de seguridad: un
 * correo de Encaja NUNCA abre una cuenta del Club que ya exista con ese correo
 * (Encaja no siempre verifica correos). Para unirlas, la persona entra con su
 * contraseña y después toca «Vincular con Encaja».
 */
import { normalizarCorreo, correoValido } from './logica.ts'

const aB64Url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export const ENCAJA = 'https://encajalab.com'
export const COOKIE_ENCAJA = 'club_encaja'

/** Lo justo de D1 que se usa aquí (lo cumple también el SQLite de Node en las pruebas). */
export type BaseEncaja = {
  prepare(sql: string): { bind(...v: unknown[]): { first<T = Record<string, unknown>>(): Promise<T | null>; run(): Promise<unknown> } }
}
export type OpcionesEncaja = {
  base: BaseEncaja
  encaja?: string
  pedir?: (u: string, i?: RequestInit) => Promise<Response>
  /** Abre la sesión del Club y devuelve la cookie. */
  sesion: (usuarioId: string) => Promise<string>
  /** La cuenta del Club con la sesión ya abierta en este navegador, si hay. */
  actual: () => Promise<string | null>
  /** Crea una cuenta nueva del Club y devuelve su id. */
  crear: (correo: string, nombre: string) => Promise<string>
}

const TABLA = 'CREATE TABLE IF NOT EXISTS enlaces_encaja (encaja TEXT PRIMARY KEY, usuario_id TEXT NOT NULL, creado INTEGER NOT NULL)'
const azar = (n: number) => aB64Url(crypto.getRandomValues(new Uint8Array(n)))
const leer = (req: Request, nombre: string) => req.headers.get('cookie')?.match(new RegExp(`(?:^|;\\s*)${nombre}=([^;]+)`))?.[1]
const volverDe = (url: URL) => `${url.origin}/api/encaja/vuelta`
const borrar = `${COOKIE_ENCAJA}=; Path=/api/encaja; HttpOnly; SameSite=Lax; Max-Age=0`
const ir = (a: string, cookies: string[] = []) => {
  const h = new Headers({ location: a, 'cache-control': 'no-store' })
  for (const c of cookies) h.append('set-cookie', c)
  return new Response(null, { status: 302, headers: h })
}

export async function encajaInicio(url: URL, op: Pick<OpcionesEncaja, 'encaja'>) {
  const estado = azar(24)
  const verificador = azar(48)
  const reto = aB64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador))))
  const seguro = url.protocol === 'https:' ? '; Secure' : ''
  const q = new URLSearchParams({ app: 'biblioteca', volver: volverDe(url), estado, reto })
  return ir(`${(op.encaja || ENCAJA).replace(/\/+$/, '')}/conectar?${q}`, [`${COOKIE_ENCAJA}=${estado}.${verificador}; Path=/api/encaja; HttpOnly; SameSite=Lax; Max-Age=600${seguro}`])
}

export async function encajaVuelta(req: Request, url: URL, op: OpcionesEncaja) {
  const fin = (que: string, cookies: string[] = []) => ir(`/?encaja=${que}`, [borrar, ...cookies])
  const [estado, verificador] = (leer(req, COOKIE_ENCAJA) ?? '').split('.')
  if (!estado || !verificador || url.searchParams.get('estado') !== estado) return fin('vencido')
  if (url.searchParams.get('error')) return fin('cancelado')
  const pedir = op.pedir ?? ((u: string, i?: RequestInit) => fetch(u, i))
  const r = await pedir(`${(op.encaja || ENCAJA).replace(/\/+$/, '')}/api/connect/canjear`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ codigo: url.searchParams.get('codigo') ?? '', app: 'biblioteca', volver: volverDe(url), verificador }),
  }).catch(() => null)
  const d = r?.ok ? ((await r.json().catch(() => null)) as { id_encaja?: string; email?: string; nombre?: string } | null) : null
  if (!d?.id_encaja) return fin('fallo')

  const { base } = op
  await base.prepare(TABLA).bind().run()
  const enlace = await base.prepare('SELECT usuario_id FROM enlaces_encaja WHERE encaja = ?').bind(d.id_encaja).first<{ usuario_id: string }>()
  const actual = await op.actual()
  if (actual) {
    if (enlace && enlace.usuario_id !== actual) return fin('otra-cuenta')
    if (!enlace) await base.prepare('INSERT INTO enlaces_encaja (encaja, usuario_id, creado) VALUES (?, ?, ?)').bind(d.id_encaja, actual, Date.now()).run()
    return fin('vinculada')
  }
  if (enlace && (await base.prepare('SELECT 1 AS si FROM usuarios WHERE id = ?').bind(enlace.usuario_id).first())) {
    return fin('ok', [await op.sesion(enlace.usuario_id)])
  }
  if (enlace) await base.prepare('DELETE FROM enlaces_encaja WHERE encaja = ?').bind(d.id_encaja).run()

  const correo = normalizarCorreo(d.email)
  if (!correoValido(correo)) return fin('fallo')
  // Ya hay una cuenta del Club con ese correo: no se entra en ella con Encaja (ver arriba).
  if (await base.prepare('SELECT 1 AS si FROM usuarios WHERE correo = ?').bind(correo).first()) return fin('existe')
  const id = await op.crear(correo, String(d.nombre ?? ''))
  await base.prepare('INSERT INTO enlaces_encaja (encaja, usuario_id, creado) VALUES (?, ?, ?)').bind(d.id_encaja, id, Date.now()).run()
  return fin('nueva', [await op.sesion(id)])
}
