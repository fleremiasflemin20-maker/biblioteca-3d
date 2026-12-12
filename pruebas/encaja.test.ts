/*
 * «Entrar con Encaja» en el Club Flemin (worker/encaja.ts), con un SQLite en
 * memoria en lugar de D1 y un Encaja simulado que comprueba el reto PKCE como
 * el de verdad (encaja-studio/cloud/src/worker.js, /api/connect/canjear).
 *
 *   npm test
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { encajaInicio, encajaVuelta, type BaseEncaja } from '../worker/encaja.ts'

const ORIGEN = 'https://biblioteca-3d.fleremiasflemin.workers.dev'
const VOLVER = `${ORIGEN}/api/encaja/vuelta`
const b64url = (b: Uint8Array) => Buffer.from(b).toString('base64url')

function baseDePrueba() {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE usuarios (id TEXT PRIMARY KEY, correo TEXT NOT NULL UNIQUE, clave TEXT NOT NULL, creado INTEGER NOT NULL, nombre TEXT, perfil TEXT)')
  const base: BaseEncaja = {
    prepare: (sql) => ({
      bind: (...v) => ({
        first: async <T,>() => (db.prepare(sql).get(...(v as never[])) as T) ?? null,
        run: async () => db.prepare(sql).run(...(v as never[])),
      }),
    }),
  }
  return { db, base }
}

function encajaFalso() {
  const codigos = new Map<string, { reto: string; persona: object }>()
  let n = 0
  return {
    autorizar(reto: string, persona: { id_encaja: string; email: string; nombre: string }) {
      const c = `c${++n}`.padEnd(32, '0')
      codigos.set(c, { reto, persona })
      return c
    },
    pedir: async (u: string, i?: RequestInit) => {
      assert.equal(u, 'https://encajalab.com/api/connect/canjear')
      const b = JSON.parse(String(i?.body))
      const d = codigos.get(b.codigo)
      codigos.delete(b.codigo)
      const reto = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(b.verificador))))
      if (!d || b.app !== 'biblioteca' || b.volver !== VOLVER || reto !== d.reto) return new Response('{}', { status: 400 })
      return Response.json({ ...d.persona, verificado: false })
    },
  }
}

async function iniciar() {
  const r = await encajaInicio(new URL(`${ORIGEN}/api/encaja/inicio`), {})
  const destino = new URL(r.headers.get('location')!)
  assert.equal(destino.origin + destino.pathname, 'https://encajalab.com/conectar')
  assert.equal(destino.searchParams.get('volver'), VOLVER)
  return { estado: destino.searchParams.get('estado')!, reto: destino.searchParams.get('reto')!, cookie: r.headers.get('set-cookie')!.split(';')[0] }
}

function club(db: DatabaseSync, base: BaseEncaja, E: ReturnType<typeof encajaFalso>, sesionAbierta: string | null = null) {
  const sesiones: string[] = []
  return {
    sesiones,
    vuelta: (q: Record<string, string>, cookie: string) =>
      encajaVuelta(new Request(`${VOLVER}?${new URLSearchParams(q)}`, { headers: { cookie } }), new URL(`${VOLVER}?${new URLSearchParams(q)}`), {
        base,
        pedir: E.pedir,
        sesion: async (id) => (sesiones.push(id), `club_sesion=${id}`),
        actual: async () => sesionAbierta,
        crear: async (correo, nombre) => {
          const id = `id-${correo}`
          db.prepare('INSERT INTO usuarios (id, correo, clave, creado, nombre) VALUES (?, ?, ?, ?, ?)').run(id, correo, 'x', 0, nombre)
          return id
        },
      }),
  }
}
const destino = (r: Response) => r.headers.get('location')

test('Crea la cuenta del Club la primera vez y entra en ella las siguientes', async () => {
  const { db, base } = baseDePrueba()
  const E = encajaFalso()
  const C = club(db, base, E)
  const ana = { id_encaja: 'u_ana', email: 'Ana@Ejemplo.com', nombre: 'Ana (ejemplo)' }
  const a = await iniciar()
  assert.equal(destino(await C.vuelta({ codigo: E.autorizar(a.reto, ana), estado: a.estado }, a.cookie)), '/?encaja=nueva')
  assert.deepEqual(C.sesiones, ['id-ana@ejemplo.com'])
  const b = await iniciar()
  assert.equal(destino(await C.vuelta({ codigo: E.autorizar(b.reto, ana), estado: b.estado }, b.cookie)), '/?encaja=ok')
  assert.deepEqual(C.sesiones, ['id-ana@ejemplo.com', 'id-ana@ejemplo.com'])
})

test('Un correo de Encaja nunca abre una cuenta del Club que ya existe', async () => {
  const { db, base } = baseDePrueba()
  db.prepare('INSERT INTO usuarios (id, correo, clave, creado) VALUES (?, ?, ?, ?)').run('dueña', 'luz@ejemplo.com', 'x', 0)
  const E = encajaFalso()
  const C = club(db, base, E)
  const a = await iniciar()
  // Alguien creó una cuenta de Encaja con el correo de Luz (Encaja no verifica todos los correos)
  assert.equal(destino(await C.vuelta({ codigo: E.autorizar(a.reto, { id_encaja: 'u_falsa', email: 'luz@ejemplo.com', nombre: 'Luz' }), estado: a.estado }, a.cookie)), '/?encaja=existe')
  assert.deepEqual(C.sesiones, [])
})

test('Con la sesión del Club abierta, vincula; y no mueve una cuenta ya vinculada', async () => {
  const { db, base } = baseDePrueba()
  db.prepare('INSERT INTO usuarios (id, correo, clave, creado) VALUES (?, ?, ?, ?)').run('luz', 'luz@ejemplo.com', 'x', 0)
  db.prepare('INSERT INTO usuarios (id, correo, clave, creado) VALUES (?, ?, ?, ?)').run('otro', 'otro@ejemplo.com', 'x', 0)
  const E = encajaFalso()
  const luz = { id_encaja: 'u_luz', email: 'luz@ejemplo.com', nombre: 'Luz' }
  const a = await iniciar()
  assert.equal(destino(await club(db, base, E, 'luz').vuelta({ codigo: E.autorizar(a.reto, luz), estado: a.estado }, a.cookie)), '/?encaja=vinculada')
  // Desde otro navegador, sin sesión: ya entra directo en la cuenta de Luz
  const C = club(db, base, E)
  const b = await iniciar()
  assert.equal(destino(await C.vuelta({ codigo: E.autorizar(b.reto, luz), estado: b.estado }, b.cookie)), '/?encaja=ok')
  assert.deepEqual(C.sesiones, ['luz'])
  // Otra cuenta del Club no puede quedarse con esa cuenta de Encaja
  const c = await iniciar()
  assert.equal(destino(await club(db, base, E, 'otro').vuelta({ codigo: E.autorizar(c.reto, luz), estado: c.estado }, c.cookie)), '/?encaja=otra-cuenta')
})

test('Rechaza estado cambiado, falta de cookie, código de otro navegador y código reusado', async () => {
  const { db, base } = baseDePrueba()
  const E = encajaFalso()
  const C = club(db, base, E)
  const p = { id_encaja: 'u_p', email: 'p@ejemplo.com', nombre: 'P' }
  const a = await iniciar()
  assert.equal(destino(await C.vuelta({ codigo: E.autorizar(a.reto, p), estado: 'otro' }, a.cookie)), '/?encaja=vencido')
  assert.equal(destino(await C.vuelta({ codigo: E.autorizar(a.reto, p), estado: a.estado }, '')), '/?encaja=vencido')
  const otro = await iniciar()
  assert.equal(destino(await C.vuelta({ codigo: E.autorizar(otro.reto, p), estado: a.estado }, a.cookie)), '/?encaja=fallo')
  const codigo = E.autorizar(a.reto, p)
  assert.equal(destino(await C.vuelta({ codigo, estado: a.estado }, a.cookie)), '/?encaja=nueva')
  assert.equal(destino(await C.vuelta({ codigo, estado: a.estado }, a.cookie)), '/?encaja=fallo')
  assert.equal(destino(await C.vuelta({ error: 'cancelado', estado: a.estado }, a.cookie)), '/?encaja=cancelado')
})
