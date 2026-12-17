import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { createInterface } from 'node:readline'
import { resolve } from 'node:path'
import { platform } from 'node:process'
import { clearTimeout, setTimeout } from 'node:timers'
import type { ViteDevServer } from 'vite'

// One local model at a time. Only prompt strings cross the browser boundary.
export function promptLab(server: ViteDevServer) {
  let child: ChildProcessWithoutNullStreams | undefined
  let pending: ((line?: string) => void) | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  function stop() {
    clearTimeout(timer)
    child?.kill()
    child = undefined
    pending?.()
    pending = undefined
  }

  function start() {
    const python = platform === 'win32' ? 'Scripts/python.exe' : 'bin/python'
    const worker = spawn(resolve(server.config.root, 'tools/ai/.venv', python),
      ['-B', '-X', 'utf8', 'tools/ai/prompt_lab.py'], { cwd: server.config.root, windowsHide: true })
    child = worker
    function failed() { if (child === worker) stop() }
    worker.on('error', failed)
    worker.on('exit', failed)
    worker.stdin.on('error', failed)
    worker.stderr.resume()
    createInterface({ input: worker.stdout }).on('line', line => {
      if (child !== worker || !pending) return
      pending(line)
      pending = undefined
      clearTimeout(timer)
      timer = setTimeout(stop, 120000)
    })
    return worker
  }

  server.httpServer?.once('close', stop)
  server.middlewares.use('/_research/prompts', async (req, res) => {
    const host = req.headers.host ?? ''
    if (req.method !== 'POST' || req.url !== '/' ||
        !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') ||
        !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
        !['http://' + host, 'https://' + host].includes(req.headers.origin ?? '') ||
        req.headers['content-type'] !== 'application/json') {
      res.writeHead(403).end()
      return
    }
    let lines: unknown
    try {
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > 160000) throw Error()
      }
      lines = JSON.parse(body)
      if (!Array.isArray(lines) || !lines.length || lines.length > 64 ||
          lines.some(x => typeof x !== 'string' || !x.trim() || x.length > 2048)) throw Error()
    } catch {
      res.writeHead(400).end()
      return
    }
    if (pending) {
      res.writeHead(429).end()
      return
    }
    clearTimeout(timer)
    const worker = child ?? start()
    timer = setTimeout(stop, 180000)
    pending = line => {
      if (!line) res.writeHead(503).end()
      else res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(line)
    }
    worker.stdin.write(JSON.stringify(lines) + '\n')
  })
}
