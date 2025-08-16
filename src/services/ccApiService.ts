import axios from 'axios'
import { log } from 'console'

const baseUrl = process.env.CC_API_BASE_URL || 'http://localhost:980/api/invoke'
const QUERY_SEARCH_URL = process.env.CC_API_QUERY_URL!

const COLLECTIONS_B64 = Buffer
  .from(JSON.stringify(['secret']))
  .toString('base64')
// WyJzZWNyZXQiXQ==

export async function submitSensitive(
  secretName: string,
  secretPayload: {
    userId: string
    questionnaireId: string
    encryptedData: string
    timestamp: string
  }
): Promise<string> {
  // monta a URL exata do seu curl
  const url = `${baseUrl}/createAsset?@collections=${COLLECTIONS_B64}`
  console.log("url", url)
  // monta o corpo conforme curl
  const body = {
    "~asset": [
      {
        "@assetType": "sensitiveResponse",
        questionnaireId: secretPayload.questionnaireId,
        respondentId: secretPayload.userId,
        encryptedPayload: secretPayload.encryptedData,
        timestamp: secretPayload.timestamp,
      },
    ],
  }

  console.log(
    'DEBUG ccApiService: submitSensitive called',
    { url, body }
  )

  try {
    const response = await axios.post(url, body, {
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/plain, */*',
      },
    })
    console.log(
      'DEBUG ccApiService: response status',
      response.status,
      'data',
      response.data
    )
  } catch (error) {
    console.error(
      'ERROR ccApiService: submitSensitive failed',
      error
    )
    throw error
  }

  // retorna secretName pra manter compatibilidade
  return secretName
}

export async function getResponsesByUser(
  userId: string,
  questionnaireId?: string
): Promise<Array<{
  "@assetType": string
  questionnaireId: string
  respondentId: string
  encryptedPayload: string
  timestamp: string
}>> {
  const selector: any = {
    "@assetType": "sensitiveResponse",
    respondentId: userId,
  }
  if (questionnaireId) selector.questionnaireId = questionnaireId

  const body = {
    query: { selector },
    collection: 'secret',
    resolve: true,
  }

  const resp = await axios.post(QUERY_SEARCH_URL, body, {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/plain, */*',
    },
  })

  const raw = resp.data.result
  return Array.isArray(raw) && raw.length > 0 && Array.isArray(raw[0])
    ? (raw.flat() as any)
    : (raw as any)
}