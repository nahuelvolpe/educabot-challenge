import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Request, Response } from 'express'
import metricsHandler from '../../src/handlers/metrics'
import { BooksProvider, BooksProviderError } from '../../src/providers/books'
import { Book } from '../../src/models/book'

const mockBooks: Book[] = [
  { id: 1, name: 'Book 1', author: 'Author 1', unitsSold: 100, price: 20 },
  { id: 2, name: 'Book 2', author: 'Author 2', unitsSold: 200, price: 15 },
  { id: 3, name: 'Book 3', author: 'Author 1', unitsSold: 300, price: 25 },
]

describe('metricsHandler', () => {
  let mockReq: Partial<Request>
  let mockRes: Partial<Response>
  let jsonMock: ReturnType<typeof vi.fn>
  let statusMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    jsonMock = vi.fn()
    statusMock = vi.fn().mockReturnThis()
    mockRes = { status: statusMock, json: jsonMock } as Partial<Response>
    mockReq = { query: {} }
  })

  it('returns metrics with no author query', async () => {
    const provider: BooksProvider = { getBooks: vi.fn().mockResolvedValue(mockBooks) }
    const handler = metricsHandler(provider)

    await handler.get(mockReq as Request<{}, {}, {}, { author?: string }>, mockRes as Response)

    expect(provider.getBooks).toHaveBeenCalled()
    expect(statusMock).toHaveBeenCalledWith(200)
    expect(jsonMock).toHaveBeenCalledWith({
      mean_units_sold: 200,
      cheapest_book: mockBooks[1],
      books_written_by_author: [],
    })
  })

  it('returns metrics with an author query', async () => {
    mockReq.query = { author: 'Author 1' }
    const provider: BooksProvider = { getBooks: vi.fn().mockResolvedValue(mockBooks) }
    const handler = metricsHandler(provider)

    await handler.get(mockReq as Request<{}, {}, {}, { author?: string }>, mockRes as Response)

    expect(statusMock).toHaveBeenCalledWith(200)
    expect(jsonMock).toHaveBeenCalledWith({
      mean_units_sold: 200,
      cheapest_book: mockBooks[1],
      books_written_by_author: [mockBooks[0], mockBooks[2]],
    })
  })

  it('returns 502 when the provider raises BooksProviderError', async () => {
    const provider: BooksProvider = {
      getBooks: vi.fn().mockRejectedValue(new BooksProviderError('upstream down')),
    }
    const handler = metricsHandler(provider)

    await handler.get(mockReq as Request<{}, {}, {}, { author?: string }>, mockRes as Response)

    expect(statusMock).toHaveBeenCalledWith(502)
    expect(jsonMock).toHaveBeenCalledWith({ error: 'Failed to fetch books from upstream service' })
  })

  it('returns 500 on unexpected errors', async () => {
    const provider: BooksProvider = {
      getBooks: vi.fn().mockRejectedValue(new Error('boom')),
    }
    const handler = metricsHandler(provider)

    await handler.get(mockReq as Request<{}, {}, {}, { author?: string }>, mockRes as Response)

    expect(statusMock).toHaveBeenCalledWith(500)
    expect(jsonMock).toHaveBeenCalledWith({ error: 'Internal server error' })
  })

  it('returns the empty-state metrics when the provider yields no books', async () => {
    const provider: BooksProvider = { getBooks: vi.fn().mockResolvedValue([]) }
    const handler = metricsHandler(provider)

    await handler.get(mockReq as Request<{}, {}, {}, { author?: string }>, mockRes as Response)

    expect(statusMock).toHaveBeenCalledWith(200)
    expect(jsonMock).toHaveBeenCalledWith({
      mean_units_sold: 0,
      cheapest_book: null,
      books_written_by_author: [],
    })
  })
})
