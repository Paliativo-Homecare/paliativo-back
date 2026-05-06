import admin from 'firebase-admin'
import serviceAccount from '../config/serviceAccountKey.json'

type RawServiceAccount = {
  project_id: string
  client_email: string
  private_key: string
}

const raw = serviceAccount as RawServiceAccount
const cred: admin.ServiceAccount = {
  projectId: raw.project_id,
  clientEmail: raw.client_email,
  privateKey: raw.private_key,
}


export default async function initFirebase() {
  console.log('🔎 serviceAccount contents:', {
      projectId: cred.projectId,
      clientEmail: cred.clientEmail,
      // não logue a chave inteira em produção, mas aqui é só para teste:
      privateKeyStartsWith: cred.privateKey?.slice(0, 20)
    });
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(cred),
    })
    console.log('✅ Firebase initialized')
  }
}
