import axios, { AxiosInstance } from 'axios'
import { Book } from '../models/book.ts'
import { BooksProvider, BooksProviderError } from './books.ts'

// Hardcoded for the challenge. In a real project this should come from env vars.
const BOOKS_API_URL = 'https://6781684b85151f714b0aa5db.mockapi.io/api/v1/books'
const REQUEST_TIMEOUT_MS = 5000

interface RawBook {
  id: number
  name: string
  author: string
  units_sold: number
  price: number
}

const isRawBook = (value: unknown): value is RawBook => {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'number' &&
    typeof v.name === 'string' &&
    typeof v.author === 'string' &&
    typeof v.units_sold === 'number' &&
    typeof v.price === 'number'
  )
}

const toBook = (raw: RawBook): Book => ({
  id: raw.id,
  name: raw.name,
  author: raw.author,
  unitsSold: raw.units_sold,
  price: raw.price,
})

const booksProvider = (client: AxiosInstance = axios.create({ timeout: REQUEST_TIMEOUT_MS })): BooksProvider => {

  const getBooks = async (): Promise<Book[]> => {
    try {
      const { data } = await client.get<unknown>(BOOKS_API_URL)

      if (!Array.isArray(data)) {
        throw new BooksProviderError('Invalid response: expected an array of books')
      }

      if (!data.every(isRawBook)) {
        throw new BooksProviderError('Invalid response: one or more items do not match the Book shape')
      }

      return data.map(toBook)
    } catch (error) {
      if (error instanceof BooksProviderError) throw error
      throw new BooksProviderError('Failed to fetch books from upstream service', error)
    }
  }

  return { getBooks }
}

export default booksProvider
