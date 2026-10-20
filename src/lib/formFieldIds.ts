/** The texts FormField can show under its control. */
export interface FormFieldMessages {
  hint?: string | null
  error?: string | null
  warning?: string | null
}

/** The id FormField gives one of its texts, e.g. "workload-ram-error". */
export function formFieldMessageId(htmlFor: string, kind: keyof FormFieldMessages): string {
  return `${htmlFor}-${kind}`
}

/** The control's aria-describedby: the ids of the texts FormField shows, or undefined for none. */
export function formFieldDescribedBy(htmlFor: string, messages: FormFieldMessages): string | undefined {
  const kinds = (['hint', 'error', 'warning'] as const).filter((kind) => messages[kind])
  return kinds.length > 0 ? kinds.map((kind) => formFieldMessageId(htmlFor, kind)).join(' ') : undefined
}
