import { describe, it, expect, vi } from 'vitest'
import type { AxiosInstance } from 'axios'
import booksProvider from '../../src/providers/booksProvider'
import { BooksProviderError } from '../../src/providers/books'

const buildClient = (impl: () => Promise<{ data: unknown }>): AxiosInstance =>
  ({ get: vi.fn().mockImplementation(impl) }) as unknown as AxiosInstance

describe('booksProvider', () => {
  it('maps a valid upstream response to Book[]', async () => {
    const client = buildClient(async () => ({
      data: [
        { id: 1, name: 'The Hobbit', author: 'J.R.R. Tolkien', units_sold: 140000000, price: 25 },
      ],
    }))

    const provider = booksProvider(client)
    const books = await provider.getBooks()

    expect(books).toEqual([
      { id: 1, name: 'The Hobbit', author: 'J.R.R. Tolkien', unitsSold: 140000000, price: 25 },
    ])
  })

  it('returns an empty array when the upstream returns []', async () => {
    const client = buildClient(async () => ({ data: [] }))
    const provider = booksProvider(client)
    expect(await provider.getBooks()).toEqual([])
  })

  it('throws BooksProviderError when the response is not an array', async () => {
    const client = buildClient(async () => ({ data: { not: 'an array' } }))
    const provider = booksProvider(client)

    await expect(provider.getBooks()).rejects.toThrow(BooksProviderError)
    await expect(provider.getBooks()).rejects.toThrow(/expected an array/i)
  })

  it('throws BooksProviderError when an item does not match the Book shape', async () => {
    const client = buildClient(async () => ({
      data: [{ id: 1, name: 'Bad', author: 'X', units_sold: 'oops', price: 10 }],
    }))
    const provider = booksProvider(client)

    await expect(provider.getBooks()).rejects.toThrow(BooksProviderError)
    await expect(provider.getBooks()).rejects.toThrow(/do not match the Book shape/i)
  })

  it('wraps network errors as BooksProviderError', async () => {
    const client = buildClient(async () => {
      throw new Error('ECONNREFUSED')
    })
    const provider = booksProvider(client)

    await expect(provider.getBooks()).rejects.toThrow(BooksProviderError)
    await expect(provider.getBooks()).rejects.toThrow(/Failed to fetch books/i)
  })
})
