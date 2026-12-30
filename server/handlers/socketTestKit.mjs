/**
 * Outils des tests de phase 6 : un vrai serveur Socket.IO (handlers de salon, de jeu
 * et d'écran) et de vrais clients `socket.io-client` qui gardent tout ce qu'ils reçoivent.
 * Les durées sont réglées par l'environnement AVANT l'import des handlers.
 */
import { createServer } from 'node:http'
import { io as connectClient } from 'socket.io-client'

export const QUESTIONS = [
  {
    id: 'q1',
    category: 'musique',
    mediaUrl: 'https://youtu.be/aaaaaaaaaaa',
    answer: 'Le Roi Lion',
    aliases: ['Lion King'],
    fields: { artist: 'Elton John' },
    timeLimit: 10,
  },
  { id: 'q2', category: 'musique', mediaUrl: 'https://youtu.be/bbbbbbbbbbb', answer: 'Song 2', fields: { artist: 'Blur' }, timeLimit: 10 },
]

export const SPEED = { mode: 'speed', hintAtStart: true, typingHelp: true }
/** Le jeu « Artistes » : l'artiste à trouver en plus du titre */
export const ARTISTS = { mode: 'classic', artists: true, hintAtStart: true, typingHelp: true }
export const CLASSIC = { mode: 'classic', hintAtStart: true, typingHelp: true }

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

export async function startServer() {
  process.env.NODE_ENV ??= 'test'
  process.env.IOZYTEST_REVEAL_MS ??= '600'
  process.env.IOZYTEST_READY_WAIT_MS ??= '0'
  const { Server } = await import('socket.io')
  const { setupRoomHandlers } = await import('./roomHandlers.js')
  const { setupGameHandlers } = await import('./gameHandlers.js')
  const { setupScreenHandlers } = await import('./screenHandlers.js')
  const { roomRepository } = await import('../infrastructure/roomRepository.js')
  const { screenRepository } = await import('../infrastructure/screenRepository.js')

  const httpServer = createServer()
  const io = new Server(httpServer)
  io.on('connection', socket => {
    setupRoomHandlers(socket, io)
    setupGameHandlers(socket, io)
    setupScreenHandlers(socket, io)
  })
  await new Promise(resolve => httpServer.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${httpServer.address().port}`
  const clients = []

  /** `options` : options socket.io-client en plus (ex. `extraHeaders` pour un cookie) */
  async function connect(options = {}) {
    const socket = connectClient(url, { transports: ['websocket'], reconnection: false, forceNew: true, ...options })
    const log = []
    const waiters = []
    socket.onAny((event, data) => {
      const entry = { event, data, used: false, at: Date.now() }
      log.push(entry)
      for (const waiter of [...waiters]) {
        if (waiter.event === event && waiter.pred(data)) {
          entry.used = true
          waiters.splice(waiters.indexOf(waiter), 1)
          waiter.resolve(data)
          break
        }
      }
    })
    await new Promise((resolve, reject) => {
      socket.once('connect', resolve)
      socket.once('connect_error', reject)
    })
    const client = {
      socket,
      log,
      emit: (event, data) => socket.emit(event, data),
      /** Prochain `event` pas encore lu (déjà reçu ou à venir) qui vérifie `pred` */
      waitFor(event, pred = () => true, timeout = 3000) {
        const found = log.find(e => !e.used && e.event === event && pred(e.data))
        if (found) {
          found.used = true
          return Promise.resolve(found.data)
        }
        return new Promise((resolve, reject) => {
          const waiter = { event, pred, resolve }
          waiters.push(waiter)
          setTimeout(() => {
            const i = waiters.indexOf(waiter)
            if (i !== -1) {
              waiters.splice(i, 1)
              reject(new Error(`« ${event} » pas reçu en ${timeout} ms`))
            }
          }, timeout)
        })
      },
      received: event => log.filter(e => e.event === event).map(e => e.data),
      errors: () => log.filter(e => e.event === 'error').map(e => e.data),
      close: () => socket.disconnect(),
    }
    clients.push(client)
    return client
  }

  async function close() {
    for (const client of clients) client.socket.disconnect()
    for (const room of roomRepository.getAll()) roomRepository.clearGameTimer(room.code)
    roomRepository.rooms.clear()
    screenRepository.clear()
    await io.close()
  }

  return { url, io, connect, close, roomRepository, screenRepository }
}

/** L'hôte crée un salon ; renvoie son code */
export async function createRoom(host, name = 'Hugo') {
  host.emit('room:create', { playerId: `id-${name}`, playerName: name, categories: ['pop'] })
  const { roomCode } = await host.waitFor('room:created')
  return roomCode
}

export async function joinRoom(player, roomCode, name) {
  player.emit('room:join', { roomCode, playerId: `id-${name}`, playerName: name })
  return player.waitFor('room:joined')
}

/** Une télé demande un code et l'hôte la jumelle */
export async function pairScreen(host, screen, roomCode) {
  screen.emit('screen:hello', {})
  const { code } = await screen.waitFor('screen:code')
  host.emit('screen:pair', { roomCode, code })
  const paired = await screen.waitFor('screen:paired')
  await host.waitFor('screen:paired-ok')
  return paired
}

export async function startGame(host, roomCode, rules = SPEED) {
  host.emit('game:start', { roomCode, questions: QUESTIONS, defaultTimeLimit: 10, rules })
  return host.waitFor('game:start')
}
