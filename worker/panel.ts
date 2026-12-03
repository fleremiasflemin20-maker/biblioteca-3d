/*
 * El panel de cada usuario, sin Cloudflare: qué STL puede elegir de regalo,
 * cómo se limpia una novedad que publica el administrador y qué modelos del
 * Club son los más nuevos. Lo prueba pruebas/panel.test.ts.
 */
import { idValido } from './logica.ts'

export const TIPOS_NOVEDAD = ['promo', 'combo', 'stl'] as const
export type TipoNovedad = (typeof TIPOS_NOVEDAD)[number]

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

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const precio = (v: unknown) => {
  const t = typeof v === 'number' ? String(v) : texto(v, 12).replace(',', '.')
  return /^\d{1,5}(\.\d{1,2})?$/.test(t) ? t : null
}

/**
 * Lo que manda el panel de administrador, ya limpio. Devuelve un mensaje de
 * error (string) si algo no cuadra.
 */
export function limpiarNovedad(d: unknown, ahora: number): Omit<Novedad, 'id' | 'creado'> | string {
  const o = (d && typeof d === 'object' ? d : {}) as Record<string, unknown>
  const tipo = TIPOS_NOVEDAD.find((t) => t === o.tipo)
  if (!tipo) return 'Elige si es promoción, combo o STL nuevo.'
  const titulo = texto(o.titulo, 80)
  if (!titulo) return 'Ponle un título.'
  const enlace = texto(o.enlace, 300)
  if (enlace && !/^https:\/\/[^\s]+$/.test(enlace)) return 'El enlace tiene que empezar por https://'
  const modelos = (Array.isArray(o.modelos) ? o.modelos : [])
    .filter((x): x is string => typeof x === 'string' && idValido(x))
    .slice(0, 12)
  const dias = Math.round(Number(o.dias))
  return {
    tipo,
    titulo,
    texto: texto(o.texto, 400) || null,
    precio: precio(o.precio),
    antes: precio(o.antes),
    enlace: enlace || null,
    modelos: [...new Set(modelos)],
    vence: Number.isFinite(dias) && dias > 0 && dias <= 365 ? ahora + dias * 86_400_000 : null,
  }
}

/** Fila de D1 → novedad para la web. */
export const novedadDeFila = (r: Record<string, unknown>): Novedad => {
  let modelos: string[] = []
  try {
    const m = JSON.parse(String(r.modelos ?? '[]'))
    if (Array.isArray(m)) modelos = m.filter((x) => typeof x === 'string')
  } catch {
    /* modelos dañados: se ignoran */
  }
  return {
    id: String(r.id),
    tipo: (TIPOS_NOVEDAD as readonly string[]).includes(String(r.tipo)) ? (r.tipo as TipoNovedad) : 'promo',
    titulo: String(r.titulo ?? ''),
    texto: (r.texto as string | null) ?? null,
    precio: (r.precio as string | null) ?? null,
    antes: (r.antes as string | null) ?? null,
    enlace: (r.enlace as string | null) ?? null,
    modelos,
    creado: Number(r.creado),
    vence: r.vence == null ? null : Number(r.vence),
  }
}

/**
 * Los modelos que se pueden elegir de regalo: los del Club (tienen archivos en
 * R2), limitados a la lista REGALOS si el administrador la puso.
 */
export function opcionesRegalo(delClub: readonly string[], lista: string | undefined) {
  const permitidos = (lista ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return permitidos.length ? delClub.filter((id) => permitidos.includes(id)) : [...delClub]
}

/** ¿Puede bajar este modelo? Con el Club activo, todo; sin él, solo su regalo. */
export const puedeBajarModelo = (modelo: string, regalo: string | null, clubActivo: boolean) => clubActivo || (!!regalo && regalo === modelo)

/**
 * De la lista de archivos de R2 (`modelos/<id>/<archivo>`), cuándo entró cada
 * modelo al Club (su primer archivo), del más nuevo al más viejo.
 */
export function modelosPorFecha(objetos: readonly { key: string; uploaded: Date | string | number }[], prefijo: string, max = 12) {
  const primero = new Map<string, number>()
  for (const o of objetos) {
    const resto = o.key.slice(prefijo.length)
    const id = resto.slice(0, resto.indexOf('/'))
    if (!id || !o.key.startsWith(prefijo)) continue
    const t = new Date(o.uploaded).getTime()
    if (!primero.has(id) || t < primero.get(id)!) primero.set(id, t)
  }
  return [...primero]
    .map(([id, fecha]) => ({ id, fecha }))
    .sort((a, b) => b.fecha - a.fecha)
    .slice(0, max)
}

/** `modelos/goku/goku-120mm.3mf` → { modelo: 'goku', archivo: 'goku-120mm.3mf' }; paquetes igual con tipo 'paquete'. */
export function deClave(clave: string) {
  const [raiz, id, ...resto] = clave.split('/')
  return { tipo: raiz === 'paquetes' ? ('paquete' as const) : ('modelo' as const), id: id ?? '', archivo: resto.join('/') }
}
