export type FieldType = 'text' | 'number' | 'select' | 'date' | 'slider' | 'checkbox'

export interface FieldDef {
  variableName: string
  displayText: string
  type: FieldType
  options?: string[]
  required: boolean
  isSensitive: boolean
  sensitive?: boolean
  min?: number
  max?: number
  page?: number
}

export interface Questionnaire {
  formType: 'register' | 'questionnaire'
  quizName?: string
  fields: FieldDef[]
  questionsPerPage?: number
}
