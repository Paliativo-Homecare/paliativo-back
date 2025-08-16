export interface ResponseItem {
  fieldTag: string;
  value: any;
  sensitive: boolean;
}

export interface ResponsePayload {
  questionnaireId: string;
  userId: string;
  responses: ResponseItem[];
}

export interface ChainRef {
  fieldTag: string;
  secretName: string;
  txId: string;
}