import express from 'express'
import cors from 'cors'
import { createProxyMiddleware } from 'http-proxy-middleware'

const app = express()
const PORT = 3001
const LOCALSTACK_URL = process.env.LOCALSTACK_URL || 'http://localhost:4566'

// Enable CORS for all origins
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD'],
    allowedHeaders: ['*'],
    exposedHeaders: ['*'],
    credentials: false,
}))

// Proxy all requests to LocalStack
app.use('/', createProxyMiddleware({
    target: LOCALSTACK_URL,
    changeOrigin: true,
    logLevel: 'warn',
    onProxyRes: (proxyRes) => {
        // Ensure CORS headers are set on every response
        proxyRes.headers['access-control-allow-origin'] = '*'
        proxyRes.headers['access-control-allow-methods'] = 'GET, POST, PUT, DELETE, PATCH, OPTIONS, HEAD'
        proxyRes.headers['access-control-allow-headers'] = '*'
        proxyRes.headers['access-control-expose-headers'] = '*'
    },
}))

app.listen(PORT, () => {
    console.log(`CORS proxy running on http://localhost:${PORT} → ${LOCALSTACK_URL}`)
})
