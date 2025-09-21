import admin from 'firebase-admin'
import { submitSensitive } from './ccApiService'

// type imports do Admin SDK (sem misturar com { firestore }):
type FBTimestamp = FirebaseFirestore.Timestamp
type FBRef = FirebaseFirestore.DocumentReference

type ChainRef = { secretName: string; txId: string; timestamp: string }

const OUTBOX = 'chainOutbox'
const MAX_ATTEMPTS = 6
const DEFAULT_LEASE_SECONDS = 60

// =======================
// Helpers de tempo/log
// =======================
function nowTs(): FBTimestamp {
  return admin.firestore.Timestamp.now()
}

function addSeconds(ts: FBTimestamp, sec: number): FBTimestamp {
  const d = ts.toDate()
  d.setSeconds(d.getSeconds() + sec)
  return admin.firestore.Timestamp.fromDate(d)
}

function backoffSeconds(attempts: number) {
  // exponencial simples: 2^attempts * 10s (cap em 15min)
  return Math.min(Math.pow(2, Math.max(0, attempts)) * 10, 15 * 60)
}

function tsToIso(ts?: FBTimestamp): string {
  if (!ts || typeof (ts as any).toDate !== 'function') return '(null)'
  try {
    return ts.toDate().toISOString()
  } catch {
    return '(invalid ts)'
  }
}

function logQueryError(label: string, err: any) {
  const code = err?.code ?? err?.status ?? 'UNKNOWN'
  const msg = err?.message ?? String(err)
  console.error(`[${label}] Query error:`, { code, msg })
  if (code === 9 || code === 'FAILED_PRECONDITION') {
    console.error(
      `[${label}] Provável falta de índice composto. Crie índices para:\n` +
      `- (status ASC, nextAttemptAt ASC)\n` +
      `- (status ASC, leaseUntil ASC)\n` +
      `Dica: execute a consulta uma vez no ambiente; o erro costuma vir com um link direto para criar o índice.`
    )
  }
}

// =======================
// API pública
// =======================
export async function enqueueOutbox(entry: {
  responseId: string
  secretName: string
  secretPayload: any
}) {
  const doc = {
    ...entry,
    attempts: 0,
    status: 'pending' as const,
    nextAttemptAt: nowTs(),
    leaseUntil: admin.firestore.Timestamp.fromDate(new Date(0)),
    lastError: null as null | string,
    createdAt: nowTs(),
    updatedAt: nowTs(),
  }
  console.log('[enqueueOutbox] upserting', {
    id: entry.responseId,
    secretName: entry.secretName
  })
  await admin.firestore().collection(OUTBOX).doc(entry.responseId).set(doc, { merge: true })
  console.log('[enqueueOutbox] ok')
}

export async function drainOutbox({ limit = 3 }: { limit?: number } = {}) {
  const db = admin.firestore()
  const now = nowTs()
  console.log('[drainOutbox] start', { limit, now: tsToIso(now) })

  const qPending = db.collection(OUTBOX)
    .where('status', '==', 'pending')
    .where('nextAttemptAt', '<=', now)
    .orderBy('nextAttemptAt', 'asc')
    .limit(limit)

  const qExpired = db.collection(OUTBOX)
    .where('status', '==', 'processing')
    .where('leaseUntil', '<=', now)
    .orderBy('leaseUntil', 'asc')
    .limit(limit)

  let snapPending: FirebaseFirestore.QuerySnapshot | undefined
  let snapExpired: FirebaseFirestore.QuerySnapshot | undefined

  try {
    snapPending = await qPending.get()
    console.log('[drainOutbox] qPending size:', snapPending.size)
  } catch (err) {
    logQueryError('qPending', err)
    // Não retornamos ainda; tentamos ao menos qExpired
  }

  try {
    snapExpired = await qExpired.get()
    console.log('[drainOutbox] qExpired size:', snapExpired.size)
  } catch (err) {
    logQueryError('qExpired', err)
  }

  const docsPending = snapPending?.docs ?? []
  const docsExpired = snapExpired?.docs ?? []
  const candidates = [...docsPending, ...docsExpired].slice(0, limit)

  if (candidates.length === 0) {
    console.log('[drainOutbox] no candidates (nenhum job pendente/expirado)')
    return
  }

  console.log('[drainOutbox] candidates:', candidates.map(d => {
    const x = d.data() as any
    return {
      id: d.id,
      status: x?.status,
      attempts: x?.attempts,
      nextAttemptAt: tsToIso(x?.nextAttemptAt),
      leaseUntil: tsToIso(x?.leaseUntil),
      lastError: x?.lastError ? String(x.lastError).slice(0, 200) : null
    }
  }))

  for (const d of candidates) {
    const ref = d.ref
    console.log('[drainOutbox] trying lease for', ref.id)
    try {
      await db.runTransaction(async tx => {
        const fresh = await tx.get(ref)
        if (!fresh.exists) {
          console.warn('[drainOutbox] doc vanished before lease', ref.id)
          return
        }

        const data = fresh.data()!
        const status = data.status as string
        const leaseUntil = data.leaseUntil as FBTimestamp
        const nextAttemptAt = data.nextAttemptAt as FBTimestamp

        const nowMillis = now.toMillis()
        const nextMillis = typeof nextAttemptAt?.toMillis === 'function' ? nextAttemptAt.toMillis() : Number.MAX_SAFE_INTEGER
        const leaseMillis = typeof leaseUntil?.toMillis === 'function' ? leaseUntil.toMillis() : 0

        const canLease =
          (status === 'pending' && nextMillis <= nowMillis) ||
          (status === 'processing' && leaseMillis <= nowMillis)

        console.log('[drainOutbox] lease check', {
          id: ref.id, status,
          nextAttemptAt: tsToIso(nextAttemptAt),
          leaseUntil: tsToIso(leaseUntil),
          canLease
        })

        if (!canLease) return

        tx.update(ref, {
          status: 'processing',
          leaseUntil: addSeconds(now, DEFAULT_LEASE_SECONDS),
          updatedAt: now,
        })
      })
    } catch (err) {
      console.error('[drainOutbox] lease transaction error', ref.id, err?.message ?? err)
      continue
    }

    try {
      await processOutboxDoc(ref)
    } catch (e: any) {
      // Evita que um throw interrompa o loop inteiro
      console.error('[drainOutbox] processOutboxDoc error:', ref.id, e?.message ?? e)
    }
  }

  console.log('[drainOutbox] done')
}

async function processOutboxDoc(ref: FBRef) {
  const db = admin.firestore()
  console.log('[processOutboxDoc] start', ref.id)
  const snap = await ref.get()
  if (!snap.exists) {
    console.warn('[processOutboxDoc] doc not found', ref.id)
    return
  }
  const data = snap.data()!
  const { responseId, secretName, secretPayload } = data
  const attempts: number = data.attempts ?? 0
  console.log('[processOutboxDoc] payload', {
    id: ref.id, responseId, secretName,
    attempts, status: data.status
  })

  try {
    // Reenvia para a blockchain
    const txId = await submitSensitive(secretName, secretPayload)
    const ts = new Date().toISOString()
    const chainRef: ChainRef = { secretName, txId, timestamp: ts }

    console.log('[processOutboxDoc] submitSensitive OK', { txId })

    // Marca sucesso no outbox e atualiza o response
    await db.runTransaction(async tx => {
      tx.update(ref, {
        status: 'succeeded',
        updatedAt: nowTs(),
      })

      const responseRef = db.collection('responses').doc(responseId)
      tx.update(responseRef, {
        onChain: true,
        chainRefs: admin.firestore.FieldValue.arrayUnion(chainRef),
        updatedAt: nowTs(),
      })
    })

    console.log('[processOutboxDoc] committed success for', ref.id)
  } catch (err: any) {
    const errMsg = (err?.message ?? String(err)).slice(0, 2000)
    const nextAttempts = attempts + 1
    const willFail = nextAttempts >= MAX_ATTEMPTS
    const update: any = {
      attempts: nextAttempts,
      lastError: errMsg,
      updatedAt: nowTs(),
    }
    if (willFail) {
      update.status = 'failed'
      console.warn('[processOutboxDoc] FAILED permanently', { id: ref.id, attempts: nextAttempts, err: errMsg })
    } else {
      update.status = 'pending'
      update.leaseUntil = admin.firestore.Timestamp.fromDate(new Date(0))
      update.nextAttemptAt = addSeconds(nowTs(), backoffSeconds(nextAttempts))
      console.warn('[processOutboxDoc] will retry later', {
        id: ref.id,
        attempts: nextAttempts,
        nextAttemptAt: tsToIso(update.nextAttemptAt),
        err: errMsg
      })
    }
    await ref.update(update)
  }
}

// =======================
// (Opcional) Gerar um doc de teste
// =======================
export async function seedOutboxTest() {
  const id = `test_${Date.now()}`
  await enqueueOutbox({
    responseId: id,
    secretName: `user1_q1_sensitive_${id}`,
    secretPayload: { fake: true, n: Math.random() }
  })
  console.log('[seedOutboxTest] created', id)
}
