import { Request, Response } from 'express'
import { BooksProvider, BooksProviderError } from '../providers/books.ts'
import { MetricsResponse } from '../models/metrics.ts'
import { buildMetrics } from '../services/metrics.ts'

interface GetMetricsQuery {
  author?: string
}

interface ErrorResponse {
  error: string
}

const metricsHandler = (booksProvider: BooksProvider) => {

  const get = async (
    req: Request<{}, {}, {}, GetMetricsQuery>,
    res: Response<MetricsResponse | ErrorResponse>,
  ): Promise<void> => {
    const { author } = req.query

    try {
      const books = await booksProvider.getBooks()
      const metrics = buildMetrics(books, author)
      res.status(200).json(metrics)
    } catch (error) {
      if (error instanceof BooksProviderError) {
        res.status(502).json({ error: 'Failed to fetch books from upstream service' })
        return
      }
      res.status(500).json({ error: 'Internal server error' })
    }
  }

  return { get }
}

export default metricsHandler
