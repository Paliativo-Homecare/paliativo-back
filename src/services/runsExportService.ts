import admin from 'firebase-admin'
import { stringify } from 'csv-stringify'
import { Readable } from 'stream'

if (!admin.apps.length) admin.initializeApp()
const db = admin.firestore()

type Order = 'asc' | 'desc'
type Kind = 'write' | 'read'
type Mode = 'backend' | 'direct'

export type RunsExportOptions = {
  kind?: Kind
  mode?: Mode
  order?: Order
  limit?: number
}

const HEADERS = [
  'run_id',
  'kind',
  'mode',
  'endpoint',
  'network_label',
  'runKey',
  'iterations',
  'ok',
  'errors',
  'success_rate',
  'startedAt',
  'finishedAt',
  'lastBeatAt',
  // ack (envio/UX)
  'ackMs_p50','ackMs_p95','ackMs_p99','ackMs_avg','ackMs_n',
  // crypto (device)
  'cryptoMs_p50','cryptoMs_p95','cryptoMs_p99','cryptoMs_avg','cryptoMs_n',
  // leitura (podem vir vazios p/ write)
  'fetchMs_p50','fetchMs_p95','fetchMs_p99','fetchMs_avg','fetchMs_n',
  'decryptMs_p50','decryptMs_p95','decryptMs_p99','decryptMs_avg','decryptMs_n',
  // opcionais (se existirem no doc)
  'commitMs_p50','commitMs_p95','commitMs_p99','commitMs_avg','commitMs_n',
  'retries_p50','retries_p95','retries_p99','retries_avg','retries_n',
]

function toISO(ts: any): string {
  try {
    if (!ts) return ''
    if (typeof ts.toDate === 'function') return ts.toDate().toISOString()
    if (typeof ts === 'string') return new Date(ts).toISOString()
    if (ts instanceof Date) return ts.toISOString()
    return ''
  } catch { return '' }
}

function modeFrom(run: any): Mode | '' {
  if (typeof run?.hasBackend === 'boolean') return run.hasBackend ? 'backend' : 'direct'
  const ep = String(run?.endpoint || '').toLowerCase()
  if (ep.includes('firestore')) return 'direct'
  if (ep.includes('/users/')) return 'backend'
  return ''
}

function g(obj: any, path: string, def: any = '') {
  return path.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), obj) ?? def
}

/**
 * Gera um stream CSV com todos os documentos de `runs/`.
 * Controller deve só setar headers e `stringifier.pipe(res)`.
 */
export async function exportRunsToCsvStream(opts: RunsExportOptions = {}): Promise<Readable> {
  const { kind, mode, order = 'asc', limit } = opts

  let q: FirebaseFirestore.Query = db.collection('runs')
  try {
    q = q.orderBy('startedAt', order)
  } catch {
    // se faltar startedAt em algum doc, continua sem orderBy
  }
  if (limit && Number.isFinite(limit) && limit > 0) q = q.limit(limit)

  const snap = await q.get()

  const stringifier = stringify({ header: true, columns: HEADERS })

  // escreve linhas de forma assíncrona (stream)
  setImmediate(async () => {
    try {
      for (const doc of snap.docs) {
        const run = doc.data() || {}
        const rowMode = modeFrom(run)

        // filtros
        if (kind && run.kind !== kind) continue
        if (mode && rowMode !== mode) continue

        const ok = Number(run.ok || 0)
        const errors = Number(run.errors || 0)
        const denom = ok + errors
        const successRate = denom ? +(ok / denom).toFixed(4) : ''

        const ack = g(run, 'stats.ack', {})
        const cry = g(run, 'stats.crypto', {})
        const fet = g(run, 'stats.fetch', {})
        const dec = g(run, 'stats.decrypt', {})
        const com = g(run, 'stats.commit', {})
        const ret = g(run, 'stats.retries', {})

        stringifier.write([
          doc.id,
          run.kind || '',
          rowMode,
          run.endpoint || '',
          run.networkLabel || '',
          g(run, 'scenario.runKey', ''),
          run.iterations ?? '',
          ok,
          errors,
          successRate,
          toISO(run.startedAt),
          toISO(run.finishedAt),
          toISO(run.lastBeatAt),

          ack.p50Ms ?? '', ack.p95Ms ?? '', ack.p99Ms ?? '', ack.avgMs ?? '', ack.n ?? '',
          cry.p50Ms ?? '', cry.p95Ms ?? '', cry.p99Ms ?? '', cry.avgMs ?? '', cry.n ?? '',
          fet.p50Ms ?? '', fet.p95Ms ?? '', fet.p99Ms ?? '', fet.avgMs ?? '', fet.n ?? '',
          dec.p50Ms ?? '', dec.p95Ms ?? '', dec.p99Ms ?? '', dec.avgMs ?? '', dec.n ?? '',

          com.p50Ms ?? '', com.p95Ms ?? '', com.p99Ms ?? '', com.avgMs ?? '', com.n ?? '',
          ret.p50Ms ?? '', ret.p95Ms ?? '', ret.p99Ms ?? '', ret.avgMs ?? '', ret.n ?? '',
        ])
      }
    } catch (e) {
      stringifier.emit('error', e as Error)
    } finally {
      stringifier.end()
    }
  })

  return stringifier
}

