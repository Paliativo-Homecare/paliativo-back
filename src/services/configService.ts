import admin from 'firebase-admin'

function getConfigDoc() {
  return admin.firestore().collection('config').doc('routingConfig')
}

export async function getRoutingConfig(): Promise<boolean> {
  const doc = await getConfigDoc().get()
  if (!doc.exists) return false
  const data = doc.data()
  return data?.useBackendRouting ?? false
}

export async function setRoutingConfig(value: boolean): Promise<void> {
  await getConfigDoc().set({ useBackendRouting: value }, { merge: true })
}

export async function toggleRoutingConfig(): Promise<boolean> {
  const current = await getRoutingConfig()
  const next = !current
  await setRoutingConfig(next)
  return next
}