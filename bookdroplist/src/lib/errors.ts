import type { Both } from './i18n'

/** An error for the browser, in both languages; handle() answers in the visitor's */
export class HttpError extends Error {
  constructor(public status: number, public text: Both) {
    super(text.en)
  }
}
