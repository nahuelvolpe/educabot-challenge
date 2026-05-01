"use strict";
Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
const express = require("express");
const cors = require("cors");
const axios = require("axios");
class BooksProviderError extends Error {
  constructor(message, cause) {
    super(message);
    this.cause = cause;
    this.name = "BooksProviderError";
  }
}
const BOOKS_API_URL = "https://6781684b85151f714b0aa5db.mockapi.io/api/v1/books";
const REQUEST_TIMEOUT_MS = 5e3;
const isRawBook = (value) => {
  if (typeof value !== "object" || value === null) return false;
  const v = value;
  return typeof v.id === "number" && typeof v.name === "string" && typeof v.author === "string" && typeof v.units_sold === "number" && typeof v.price === "number";
};
const toBook = (raw) => ({
  id: raw.id,
  name: raw.name,
  author: raw.author,
  unitsSold: raw.units_sold,
  price: raw.price
});
const booksProvider = (client = axios.create({ timeout: REQUEST_TIMEOUT_MS })) => {
  const getBooks = async () => {
    try {
      const { data } = await client.get(BOOKS_API_URL);
      if (!Array.isArray(data)) {
        throw new BooksProviderError("Invalid response: expected an array of books");
      }
      if (!data.every(isRawBook)) {
        throw new BooksProviderError("Invalid response: one or more items do not match the Book shape");
      }
      return data.map(toBook);
    } catch (error) {
      if (error instanceof BooksProviderError) throw error;
      throw new BooksProviderError("Failed to fetch books from upstream service", error);
    }
  };
  return { getBooks };
};
const getMeanUnitsSold = (books) => {
  if (books.length === 0) return 0;
  const totalUnitsSold = books.reduce((sum, book) => sum + book.unitsSold, 0);
  return totalUnitsSold / books.length;
};
const getCheapestBook = (books) => {
  if (books.length === 0) return null;
  return books.reduce((cheapest, book) => book.price < cheapest.price ? book : cheapest, books[0]);
};
const getBooksWrittenByAuthor = (books, author) => {
  return books.filter((book) => book.author.toLowerCase() === author.toLowerCase());
};
const buildMetrics = (books, author) => ({
  mean_units_sold: getMeanUnitsSold(books),
  cheapest_book: getCheapestBook(books),
  books_written_by_author: author ? getBooksWrittenByAuthor(books, author) : []
});
const metricsHandler = (booksProvider2) => {
  const get = async (req, res) => {
    const { author } = req.query;
    try {
      const books = await booksProvider2.getBooks();
      const metrics = buildMetrics(books, author);
      res.status(200).json(metrics);
    } catch (error) {
      if (error instanceof BooksProviderError) {
        res.status(502).json({ error: "Failed to fetch books from upstream service" });
        return;
      }
      res.status(500).json({ error: "Internal server error" });
    }
  };
  return { get };
};
const app = express();
const PORT = process.env.PORT || 3e3;
app.use(express.json());
app.use(cors());
const provider = booksProvider();
const handler = metricsHandler(provider);
app.get("/", handler.get);
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
exports.app = app;
