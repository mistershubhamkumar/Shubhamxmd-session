const express = require('express')
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')

const app = express()
app.use(express.json({ limit: '1mb' }))
app.use(express.static(path.join(__dirname, 'public')))

const PORT = process.env.PORT || 3000
const SESSIONS_FILE = path.join(__dirname, 'sessions.json')

let sessions = {}
try {
  sessions = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8'))
} catch (err) {
  sessions = {}
}

function saveSessions() {
  try {
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(sessions))
  } catch (err) {}
}

let baileysModule = null
async function loadBaileys() {
  if (!baileysModule) baileysModule = await import('baileys')
  return baileysModule
}

const silentLogger = {
  level: 'silent',
  child() {
    return silentLogger
  },
  trace() {},
  debug() {},
  info() {},
  warn() {},
  error() {},
  fatal() {},
}

function makeAuthState(b) {
  const creds = b.initAuthCreds()
  const keys = {}

  const state = {
    creds,
    keys: {
      get: async (type, ids) => {
        const data = {}
        for (const id of ids) {
          let value = keys[type] ? keys[type][id] : undefined
          if (type === 'app-state-sync-key' && value) {
            value = b.proto.Message.AppStateSyncKeyData.fromObject(value)
          }
          data[id] = value
        }
        return data
      },
      set: async (data) => {
        for (const type in data) {
          keys[type] = keys[type] || {}
          for (const id in data[type]) {
            const value = data[type][id]
            if (value) keys[type][id] = value
            else delete keys[type][id]
          }
        }
      },
    },
  }

  return { creds, keys, state }
}

const pending = new Map()

async function startPair(number) {
  const b = await loadBaileys()
  const { creds, keys, state } = makeAuthState(b)

  const pairId = crypto.randomBytes(8).toString('hex')
  const entry = { status: 'starting', code: null, sessionId: null, error: null }
  pending.set(pairId, entry)

  return await new Promise((resolve) => {
    let resolved = false
    const finish = (result) => {
      if (resolved) return
      resolved = true
      resolve(result)
    }

    const openSocket = () => {
      const sock = b.default({
        auth: state,
        printQRInTerminal: false,
        logger: silentLogger,
        browser: ['Ubuntu', 'Chrome', '120.0.0'],
      })

      let asked = false
      const askCode = async () => {
        if (asked) return
        asked = true
        try {
          const code = await sock.requestPairingCode(number)
          entry.code = code
          entry.status = 'code'
          finish({ pairId, code })
        } catch (err) {
          entry.error = (err && err.message) || String(err)
          entry.status = 'error'
          finish({ pairId, error: entry.error })
        }
      }

      sock.ev.on('connection.update', (update) => {
        if (update.qr) askCode()

        if (update.connection === 'open') {
          const json = JSON.stringify({ creds, keys }, b.BufferJSON.replacer)
          const sid = crypto.randomBytes(8).toString('hex')
          sessions[sid] = json
          saveSessions()
          entry.sessionId = sid
          entry.status = 'connected'
          try {
            sock.end()
          } catch (err) {}
        }

        if (update.connection === 'close') {
          const statusCode =
            update.lastDisconnect &&
            update.lastDisconnect.error &&
            update.lastDisconnect.error.output &&
            update.lastDisconnect.error.output.statusCode

          if (statusCode === 515) {
            // pairing ke baad WhatsApp restart maangta hai — naya socket banao
            openSocket()
          } else if (entry.status !== 'connected' && entry.status !== 'code') {
            entry.status = 'error'
            entry.error = entry.error || 'connection closed (' + (statusCode || 'unknown') + ')'
          }
        }
      })

      setTimeout(askCode, 4000)
    }

    openSocket()
    setTimeout(() => finish({ pairId, error: 'timeout' }), 60000)
  })
}

app.post('/api/pair', async (req, res) => {
  const number = String((req.body && req.body.number) || '').replace(/[^0-9]/g, '')
  if (number.length < 10 || number.length > 15) {
    return res
      .status(400)
      .json({ error: 'Number sahi nahi hai — country code ke saath likho, jaise 916260273863' })
  }

  try {
    const result = await startPair(number)
    res.json(result)
  } catch (err) {
    res.status(500).json({ error: (err && err.message) || String(err) })
  }
})

app.get('/api/status/:pairId', (req, res) => {
  const entry = pending.get(req.params.pairId)
  if (!entry) return res.status(404).json({ error: 'not found' })
  res.json(entry)
})

app.get('/json/:id/qwertyuiopop', (req, res) => {
  const json = sessions[req.params.id]
  if (!json) return res.status(404).json({ error: 'session not found' })
  res.type('application/json').send(json)
})

app.listen(PORT, () => {
  console.log('Shubham Md Lite session site running on port ' + PORT)
})
