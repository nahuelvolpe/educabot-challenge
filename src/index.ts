import express from 'express'
import cors from 'cors'
import booksProvider from './providers/booksProvider.ts'
import metricsHandler from './handlers/metrics.ts'

const app = express()
const PORT = process.env.PORT || 3000

app.use(express.json())
app.use(cors())

const provider = booksProvider()
const handler = metricsHandler(provider)
app.get('/', handler.get)

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})

export { app }
