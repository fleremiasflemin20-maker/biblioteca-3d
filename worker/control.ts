/*
 * Panel de control del administrador, sin Cloudflare: cómo se clasifica cada
 * cuenta (entró hace poco o no, quiere unirse, pagó o no) y el resumen de
 * arriba. Lo prueba pruebas/control.test.ts.
 */
import { paqueteValido } from './paquetes.ts'

const DIA = 86_400_000
/** Cuenta como "entró hace poco" si volvió en los últimos 7 días. */
export const RECIENTE = 7 * DIA

export const MEDIOS = ['transferencia', 'paypal'] as const
export type Medio = (typeof MEDIOS)[number]

/** 'club' o 'paquete:<id>'. Null si no es válido. */
export function tipoSolicitud(v: unknown): string | null {
  if (v === 'club') return v
  if (typeof v === 'string' && v.startsWith('paquete:') && paqueteValido(v.slice(8))) return v
  return null
}
export const medioValido = (v: unknown): v is Medio => typeof v === 'string' && (MEDIOS as readonly string[]).includes(v)

/** El día de una fecha en hora de Ecuador (UTC-5, sin horario de verano). */
export const diaEcuador = (ms: number) => new Date(ms - 5 * 3_600_000).toISOString().slice(0, 10)

export type Solicitud = { tipo: string; medio: string; fecha: number; veces: number; descartada: number | null }
export type FilaControl = {
  id: string
  correo: string
  nombre: string | null
  creado: number
  ultimo_ingreso: number | null
  ingresos: number
  visto: number | null
  vence: number | null
  proveedor: string | null
  descargas: number
  compras: string[]
  solicitudes: Solicitud[]
}

export type EstadoCuenta = {
  /** Volvió (o se registró) en los últimos 7 días. */
  reciente: boolean
  /** Se registró y nunca volvió a entrar. */
  nuncaVolvio: boolean
  socio: boolean
  /** Fue socio y ya se le venció. */
  vencido: boolean
  /** Pagó algo alguna vez: el Club (activo o vencido) o algún paquete. */
  pago: boolean
  /** Pidió pagar (Club o paquete) y aún no tiene lo que pidió. */
  pendiente: Solicitud[]
}

const ultimaVez = (f: FilaControl) => Math.max(f.ultimo_ingreso ?? 0, f.visto ?? 0, f.creado)

export function estadoCuenta(f: FilaControl, ahora: number): EstadoCuenta {
  const socio = !!f.vence && f.vence > ahora
  const vencido = !!f.vence && !socio
  const pendiente = f.solicitudes.filter((s) => {
    if (s.descartada && s.descartada >= s.fecha) return false
    if (s.tipo === 'club') return !socio
    return !f.compras.includes(s.tipo.slice(8)) && !socio
  })
  return {
    reciente: ahora - ultimaVez(f) <= RECIENTE,
    nuncaVolvio: (f.ingresos ?? 0) <= 1 && !f.visto && ahora - f.creado > DIA,
    socio,
    vencido,
    pago: !!f.vence || f.compras.length > 0,
    pendiente,
  }
}

export const FILTROS = ['todos', 'recientes', 'ausentes', 'quieren', 'pagaron', 'noPagaron', 'socios', 'vencidos'] as const
export type Filtro = (typeof FILTROS)[number]

export function pasaFiltro(e: EstadoCuenta, filtro: Filtro) {
  switch (filtro) {
    case 'todos':
      return true
    case 'recientes':
      return e.reciente
    case 'ausentes':
      return !e.reciente
    case 'quieren':
      return e.pendiente.length > 0
    case 'pagaron':
      return e.pago
    case 'noPagaron':
      return !e.pago
    case 'socios':
      return e.socio
    case 'vencidos':
      return e.vencido
  }
}

export function resumenControl(filas: FilaControl[], ahora: number) {
  const r = { cuentas: filas.length, nuevas7: 0, recientes: 0, ausentes: 0, nuncaVolvieron: 0, quieren: 0, pagaron: 0, noPagaron: 0, socios: 0, vencidos: 0, compras: 0, descargas: 0 }
  for (const f of filas) {
    const e = estadoCuenta(f, ahora)
    if (ahora - f.creado <= RECIENTE) r.nuevas7++
    if (e.reciente) r.recientes++
    else r.ausentes++
    if (e.nuncaVolvio) r.nuncaVolvieron++
    if (e.pendiente.length) r.quieren++
    if (e.pago) r.pagaron++
    else r.noPagaron++
    if (e.socio) r.socios++
    if (e.vencido) r.vencidos++
    r.compras += f.compras.length
    r.descargas += f.descargas
  }
  return r
}
