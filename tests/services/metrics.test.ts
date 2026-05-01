import { describe, it, expect } from 'vitest'
import { Book } from '../../src/models/book'
import {
  buildMetrics,
  getBooksWrittenByAuthor,
  getCheapestBook,
  getMeanUnitsSold,
} from '../../src/services/metrics'

const books: Book[] = [
  { id: 1, name: 'Book 1', author: 'Author 1', unitsSold: 100, price: 20 },
  { id: 2, name: 'Book 2', author: 'Author 2', unitsSold: 200, price: 15 },
  { id: 3, name: 'Book 3', author: 'Author 1', unitsSold: 300, price: 25 },
]

describe('getMeanUnitsSold', () => {
  it('returns the mean of units sold', () => {
    expect(getMeanUnitsSold(books)).toBe(200)
  })

  it('returns 0 for an empty list', () => {
    expect(getMeanUnitsSold([])).toBe(0)
  })

  it('returns the value itself for a single book', () => {
    expect(getMeanUnitsSold([books[0]])).toBe(100)
  })
})

describe('getCheapestBook', () => {
  it('returns the cheapest book', () => {
    expect(getCheapestBook(books)).toEqual(books[1])
  })

  it('returns null for an empty list', () => {
    expect(getCheapestBook([])).toBeNull()
  })

  it('returns the first book when there is a price tie', () => {
    const tied: Book[] = [
      { id: 1, name: 'A', author: 'X', unitsSold: 1, price: 10 },
      { id: 2, name: 'B', author: 'Y', unitsSold: 2, price: 10 },
    ]
    expect(getCheapestBook(tied)).toEqual(tied[0])
  })
})

describe('getBooksWrittenByAuthor', () => {
  it('returns books matching the author', () => {
    expect(getBooksWrittenByAuthor(books, 'Author 1')).toEqual([books[0], books[2]])
  })

  it('matches author case-insensitively', () => {
    expect(getBooksWrittenByAuthor(books, 'author 1')).toEqual([books[0], books[2]])
  })

  it('returns an empty array when no author matches', () => {
    expect(getBooksWrittenByAuthor(books, 'Unknown')).toEqual([])
  })
})

describe('buildMetrics', () => {
  it('builds the full metrics response without an author filter', () => {
    expect(buildMetrics(books)).toEqual({
      mean_units_sold: 200,
      cheapest_book: books[1],
      books_written_by_author: [],
    })
  })

  it('builds the full metrics response with an author filter', () => {
    expect(buildMetrics(books, 'Author 1')).toEqual({
      mean_units_sold: 200,
      cheapest_book: books[1],
      books_written_by_author: [books[0], books[2]],
    })
  })

  it('handles an empty list gracefully', () => {
    expect(buildMetrics([])).toEqual({
      mean_units_sold: 0,
      cheapest_book: null,
      books_written_by_author: [],
    })
  })
})
