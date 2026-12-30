import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateRawSync } from 'node:zlib'
import { build as esbuildBuild } from 'esbuild'
import { writeVersionMetadata } from './extension-metadata.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = join(root, 'extension')
const build = join(source, 'build')
const outputDirectory = join(root, 'public', 'downloads')
const archivePath = join(outputDirectory, 'suwenbox-privacy-shield.zip')

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function makeZip(files) {
  const localEntries = []
  const centralEntries = []
  let offset = 0
  const dosTime = 0
  const dosDate = 33

  for (const [name, content] of files) {
    const fileName = Buffer.from(name, 'utf8')
    const data = deflateRawSync(content)
    const checksum = crc32(content)
    const localHeader = Buffer.alloc(30)
    localHeader.writeUInt32LE(0x04034b50, 0)
    localHeader.writeUInt16LE(20, 4)
    localHeader.writeUInt16LE(0x0800, 6)
    localHeader.writeUInt16LE(8, 8)
    localHeader.writeUInt16LE(dosTime, 10)
    localHeader.writeUInt16LE(dosDate, 12)
    localHeader.writeUInt32LE(checksum, 14)
    localHeader.writeUInt32LE(data.length, 18)
    localHeader.writeUInt32LE(content.length, 22)
    localHeader.writeUInt16LE(fileName.length, 26)
    localHeader.writeUInt16LE(0, 28)
    localEntries.push(localHeader, fileName, data)

    const centralHeader = Buffer.alloc(46)
    centralHeader.writeUInt32LE(0x02014b50, 0)
    centralHeader.writeUInt16LE(20, 4)
    centralHeader.writeUInt16LE(20, 6)
    centralHeader.writeUInt16LE(0x0800, 8)
    centralHeader.writeUInt16LE(8, 10)
    centralHeader.writeUInt16LE(dosTime, 12)
    centralHeader.writeUInt16LE(dosDate, 14)
    centralHeader.writeUInt32LE(checksum, 16)
    centralHeader.writeUInt32LE(data.length, 20)
    centralHeader.writeUInt32LE(content.length, 24)
    centralHeader.writeUInt16LE(fileName.length, 28)
    centralHeader.writeUInt16LE(0, 30)
    centralHeader.writeUInt16LE(0, 32)
    centralHeader.writeUInt16LE(0, 34)
    centralHeader.writeUInt16LE(0, 36)
    centralHeader.writeUInt32LE(0, 38)
    centralHeader.writeUInt32LE(offset, 42)
    centralEntries.push(centralHeader, fileName)
    offset += localHeader.length + fileName.length + data.length
  }

  const centralDirectory = Buffer.concat(centralEntries)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(0, 4)
  end.writeUInt16LE(0, 6)
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(centralDirectory.length, 12)
  end.writeUInt32LE(offset, 16)
  end.writeUInt16LE(0, 20)
  return Buffer.concat([...localEntries, centralDirectory, end])
}

function collectFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return collectFiles(path)
    return [[relative(build, path).split('\\').join('/'), readFileSync(path)]]
  })
}

export async function buildExtension() {
  rmSync(build, { recursive: true, force: true })
  mkdirSync(build, { recursive: true })
  execFileSync(process.execPath, [join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '--project', join(source, 'tsconfig.json'), '--noEmit'], { cwd: root, stdio: 'inherit' })
  await esbuildBuild({
    absWorkingDir: root,
    entryPoints: [join(source, 'src', 'popup.ts'), join(source, 'src', 'dashboard.ts'), join(source, 'src', 'live.ts'), join(source, 'src', 'updateBackground.ts')],
    outdir: join(build, 'src'),
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'chrome120',
  })

  for (const file of ['manifest.json', 'popup.html', 'popup.css', 'dashboard.html', 'dashboard.css', 'live.html', 'live.css', 'THIRD_PARTY_NOTICES.txt']) {
    const content = readFileSync(join(source, file))
    const manifest = file === 'manifest.json' ? JSON.parse(content.toString('utf8')) : undefined
    if (manifest && (manifest.manifest_version !== 3 || !manifest.action?.default_popup)) {
      throw new Error('Extension manifest validation failed.')
    }
    const target = join(build, file)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, content)
  }
  const trackerData = join(build, 'data')
  mkdirSync(trackerData, { recursive: true })
  writeFileSync(join(trackerData, 'tracker-domains.json'), readFileSync(join(source, 'data', 'tracker-domains.json')))
  const licenseDirectory = join(trackerData, 'licenses')
  mkdirSync(licenseDirectory, { recursive: true })
  for (const file of ['GPL-3.0.txt', 'MPL-2.0.txt', 'TLDTS-MIT.txt']) {
    writeFileSync(join(licenseDirectory, file), readFileSync(join(source, 'data', 'licenses', file)))
  }

  const files = collectFiles(build)
  if (!files.some(([name]) => name === 'manifest.json') || !files.some(([name]) => name === 'src/popup.js') || !files.some(([name]) => name === 'src/live.js') || !files.some(([name]) => name === 'src/updateBackground.js')) {
    throw new Error('Extension archive is missing its manifest or compiled popup.')
  }
  mkdirSync(outputDirectory, { recursive: true })
  writeFileSync(archivePath, makeZip(files))
  const metadata = writeVersionMetadata(root)
  console.log(`Generated ${relative(root, join(root, 'public', 'extension-version.json'))} for version ${metadata.version}.`)
  console.log(`Built ${relative(root, archivePath)} (${files.length} files).`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await buildExtension()
