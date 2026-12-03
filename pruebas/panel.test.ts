/*
 * El panel de cada usuario sin Cloudflare: regalo, novedades y STL nuevos.
 *
 *   npm test
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deClave, limpiarNovedad, modelosPorFecha, novedadDeFila, opcionesRegalo, puedeBajarModelo } from '../worker/panel.ts'

const AHORA = Date.parse('2026-12-03T12:00:00Z')

test('el regalo solo deja bajar ese modelo; el Club deja bajar todo', () => {
  assert.equal(puedeBajarModelo('goku', 'goku', false), true)
  assert.equal(puedeBajarModelo('vegeta', 'goku', false), false)
  assert.equal(puedeBajarModelo('vegeta', null, false), false)
  assert.equal(puedeBajarModelo('vegeta', null, true), true)
})

test('los regalos se eligen entre los modelos del Club, o solo los de REGALOS', () => {
  assert.deepEqual(opcionesRegalo(['a', 'b', 'c'], undefined), ['a', 'b', 'c'])
  assert.deepEqual(opcionesRegalo(['a', 'b', 'c'], ' c, a ,zz'), ['a', 'c'])
  assert.deepEqual(opcionesRegalo([], 'a'), [])
})

test('una novedad se limpia antes de guardarla', () => {
  assert.equal(typeof limpiarNovedad({ tipo: 'otro', titulo: 'x' }, AHORA), 'string')
  assert.equal(typeof limpiarNovedad({ tipo: 'promo', titulo: '  ' }, AHORA), 'string')
  assert.equal(typeof limpiarNovedad({ tipo: 'promo', titulo: 'x', enlace: 'javascript:alert(1)' }, AHORA), 'string')
  const n = limpiarNovedad({ tipo: 'combo', titulo: ' Combo   Saiyajin ', precio: '9,5', antes: 'gratis', modelos: ['goku', 'goku', '../x', 3], dias: 7 }, AHORA)
  assert.ok(typeof n !== 'string')
  assert.equal(n.titulo, 'Combo Saiyajin')
  assert.equal(n.precio, '9.5')
  assert.equal(n.antes, null)
  assert.deepEqual(n.modelos, ['goku'])
  assert.equal(n.vence, AHORA + 7 * 86_400_000)
  const sinFin = limpiarNovedad({ tipo: 'stl', titulo: 'Nuevo', dias: '' }, AHORA)
  assert.ok(typeof sinFin !== 'string' && sinFin.vence === null)
})

test('una fila dañada de D1 no rompe el panel', () => {
  const n = novedadDeFila({ id: 'x', tipo: 'raro', titulo: 'T', modelos: '{no es json', creado: '5', vence: null })
  assert.equal(n.tipo, 'promo')
  assert.deepEqual(n.modelos, [])
  assert.equal(n.creado, 5)
})

test('STL nuevos: cada modelo cuenta desde su primer archivo, del más nuevo al más viejo', () => {
  const r = modelosPorFecha(
    [
      { key: 'modelos/goku/a.stl', uploaded: new Date(300) },
      { key: 'modelos/goku/b.stl', uploaded: new Date(100) },
      { key: 'modelos/broly/a.3mf', uploaded: new Date(200) },
      { key: 'paquetes/x/a.zip', uploaded: new Date(999) },
    ],
    'modelos/',
  )
  assert.deepEqual(r, [
    { id: 'broly', fecha: 200 },
    { id: 'goku', fecha: 100 },
  ])
})

test('la clave de R2 dice qué se descargó', () => {
  assert.deepEqual(deClave('modelos/goku/goku-120mm.3mf'), { tipo: 'modelo', id: 'goku', archivo: 'goku-120mm.3mf' })
  assert.deepEqual(deClave('paquetes/gta-vi-01/parte 1.zip'), { tipo: 'paquete', id: 'gta-vi-01', archivo: 'parte 1.zip' })
})
