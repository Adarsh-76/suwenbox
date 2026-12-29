import { createServer } from 'node:http'

const port = Number(process.env.SUWENBOX_FIXTURE_PORT ?? 4178)

const page = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SuwenBox local live-monitor fixture</title>
<style>body{max-width:760px;margin:3rem auto;padding:0 1rem;font:16px/1.5 system-ui;background:#101812;color:#e8f4eb}button{padding:.7rem;margin:.3rem}p{color:#b6c5ba}</style>
<h1>Controlled local resource fixture</h1>
<p>This fixture serves only loopback requests. Start a live scan in the extension, then use the buttons to make real local HTTP requests and observe genuine Resource Timing events.</p>
<p>Initial page-load script resources are baseline events. Each button loads an actual test resource when clicked. The scheduled button makes one real request five seconds after you activate it.</p>
<button id="script">Load one script now</button>
<button id="image">Load one small image now</button>
<button id="scheduled">Load a script after 5 seconds</button>
<p id="state" role="status" aria-live="polite">Ready. No resources have been requested by the controls.</p>
<script src="/fixture.js"></script>
<script src="/initial-resource.js"></script>
</html>`

const clientScript = `let nextResource = 0
function requestScript(label) {
  const script = document.createElement('script')
  script.src = '/resource.js?fixture=' + encodeURIComponent(label) + '-' + (++nextResource)
  script.onload = () => { document.querySelector('#state').textContent = 'Loaded a real local script resource: ' + label }
  document.body.append(script)
}
document.querySelector('#script').addEventListener('click', () => requestScript('immediate'))
document.querySelector('#image').addEventListener('click', () => {
  const image = document.createElement('img')
  image.alt = 'One-pixel local fixture image'
  image.src = '/pixel.gif?fixture=image-' + (++nextResource)
  image.onload = () => { document.querySelector('#state').textContent = 'Loaded a real local one-pixel image resource.' }
  document.body.append(image)
})
document.querySelector('#scheduled').addEventListener('click', () => {
  document.querySelector('#state').textContent = 'A real local script request is scheduled in five seconds.'
  window.setTimeout(() => requestScript('scheduled'), 5000)
})`

const pixel = Buffer.from('R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=', 'base64')

const server = createServer((request, response) => {
  const pathname = new URL(request.url ?? '/', `http://127.0.0.1:${port}`).pathname
  response.setHeader('Cache-Control', 'no-store')
  if (pathname === '/') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page)
  } else if (pathname === '/fixture.js') {
    response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' }).end(clientScript)
  } else if (pathname === '/initial-resource.js' || pathname === '/resource.js') {
    response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' }).end('globalThis.suwenboxFixtureResourceLoaded = true;')
  } else if (pathname === '/pixel.gif') {
    response.writeHead(200, { 'Content-Type': 'image/gif' }).end(pixel)
  } else {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found')
  }
})

server.listen(port, '127.0.0.1', () => {
  console.log(`Local live-monitor fixture: http://127.0.0.1:${port}/ (loopback only)`)
  console.log('Stop with Ctrl+C. The fixture makes only local requests and does not send telemetry.')
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)))
}
