/*
 * Panel de control del administrador sin Cloudflare: quién entró, quién quiere
 * unirse y quién pagó.
 *
 *   npm test
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { diaEcuador, estadoCuenta, pasaFiltro, resumenControl, tipoSolicitud, type FilaControl } from '../worker/control.ts'

const AHORA = Date.parse('2026-12-08T17:00:00Z')
const DIA = 86_400_000
const fila = (f: Partial<FilaControl>): FilaControl => ({
  id: 'u',
  correo: 'a@b.ec',
  nombre: null,
  creado: AHORA - 30 * DIA,
  ultimo_ingreso: null,
  ingresos: 1,
  visto: null,
  vence: null,
  proveedor: null,
  descargas: 0,
  compras: [],
  solicitudes: [],
  ...f,
})

test('solo se aceptan solicitudes del Club o de un paquete que existe', () => {
  assert.equal(tipoSolicitud('club'), 'club')
  assert.equal(tipoSolicitud('paquete:no-existe'), null)
  assert.equal(tipoSolicitud(3), null)
})

test('el día se cuenta en hora de Ecuador', () => {
  assert.equal(diaEcuador(Date.parse('2026-12-09T03:00:00Z')), '2026-12-08')
})

test('entró hace poco o no ha vuelto', () => {
  assert.equal(estadoCuenta(fila({ ultimo_ingreso: AHORA - 2 * DIA }), AHORA).reciente, true)
  const e = estadoCuenta(fila({}), AHORA)
  assert.equal(e.reciente, false)
  assert.equal(e.nuncaVolvio, true)
  assert.equal(pasaFiltro(e, 'ausentes'), true)
})

test('quien pidió el Club y no pagó queda pendiente; al activarlo, ya no', () => {
  const pidio = { tipo: 'club', medio: 'transferencia', fecha: AHORA - DIA, veces: 2, descartada: null }
  const e = estadoCuenta(fila({ solicitudes: [pidio] }), AHORA)
  assert.equal(e.pendiente.length, 1)
  assert.equal(e.pago, false)
  const socio = estadoCuenta(fila({ solicitudes: [pidio], vence: AHORA + 10 * DIA, proveedor: 'manual' }), AHORA)
  assert.equal(socio.pendiente.length, 0)
  assert.equal(socio.pago, true)
  assert.equal(socio.socio, true)
  const descartada = estadoCuenta(fila({ solicitudes: [{ ...pidio, descartada: AHORA }] }), AHORA)
  assert.equal(descartada.pendiente.length, 0)
})

test('el resumen cuenta cada grupo', () => {
  const r = resumenControl(
    [
      fila({ id: '1', ultimo_ingreso: AHORA - DIA, vence: AHORA + DIA }),
      fila({ id: '2', vence: AHORA - DIA }),
      fila({ id: '3', creado: AHORA - DIA, solicitudes: [{ tipo: 'club', medio: 'paypal', fecha: AHORA, veces: 1, descartada: null }] }),
    ],
    AHORA,
  )
  assert.deepEqual(
    { cuentas: r.cuentas, recientes: r.recientes, socios: r.socios, vencidos: r.vencidos, pagaron: r.pagaron, noPagaron: r.noPagaron, quieren: r.quieren },
    { cuentas: 3, recientes: 2, socios: 1, vencidos: 1, pagaron: 2, noPagaron: 1, quieren: 1 },
  )
})
