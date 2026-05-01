import { Book } from '../models/book.ts'

export type BooksProvider = {
  getBooks: () => Promise<Book[]>
}

export class BooksProviderError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message)
    this.name = 'BooksProviderError'
  }
}
