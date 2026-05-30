#!/usr/bin/env node
// ReproTrack export-bundle verifier — offline, zero npm dependencies.
//
// Run from the unzipped bundle directory:
//   node verify.mjs
//
// Verifies that:
//   1. The bundle was signed by ReproTrack's Ed25519 private key
//   2. Every file in the bundle matches the SHA-256 hash listed in manifest.json
//
// Public key baked in below. Cross-reference against:
//   - reprotrack.ca/verify/pubkey      (production endpoint)
//   - xponential-design.github.io/reprotrack-verify/pubkey.pem
//                                       (off-infra mirror, separate
//                                        credentials, separate provider)
// If all three match the bundled key, the verifier is genuine.

import { readFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash, createPublicKey, verify } from 'node:crypto'

const PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAw+pHtOxLB1BY2HmYAMYid6TPpR769xLqutFSKJTsdVY=
-----END PUBLIC KEY-----
`

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname)

function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function fail(msg) {
  console.error('\x1b[31m✗\x1b[0m', msg)
  process.exit(1)
}

function ok(msg) {
  console.log('\x1b[32m✓\x1b[0m', msg)
}

// 1. Load manifest, signature, public key
let manifestBytes, signatureBytes, manifest
try {
  manifestBytes  = readFileSync(join(root, 'manifest.json'))
  signatureBytes = readFileSync(join(root, 'signature.bin'))
  manifest       = JSON.parse(manifestBytes.toString('utf8'))
} catch (e) {
  fail('Missing manifest.json or signature.bin — is this an unzipped ReproTrack bundle? ' + e.message)
}

// 2. Verify signature
const publicKey = createPublicKey({ key: PUBLIC_KEY_PEM, format: 'pem', type: 'spki' })
const sigValid  = verify(null, manifestBytes, publicKey, signatureBytes)
if (!sigValid) fail('SIGNATURE INVALID — the manifest was modified after signing, or the signature does not match ReproTrack\'s public key.')
ok('Signature valid (signed by ReproTrack)')

// 3. Re-hash every listed file and compare
const files = manifest.files || {}
const fileNames = Object.keys(files).sort()
let mismatches = 0
let missing    = 0
for (const filename of fileNames) {
  let actual
  try {
    actual = sha256Hex(readFileSync(join(root, filename)))
  } catch {
    console.error('\x1b[31m✗\x1b[0m MISSING', filename)
    missing++
    continue
  }
  const expected = (files[filename] || '').replace(/^sha256:/, '')
  if (actual !== expected) {
    console.error('\x1b[31m✗\x1b[0m MISMATCH', filename)
    console.error('     expected:', expected)
    console.error('     actual:  ', actual)
    mismatches++
  }
}

if (missing > 0 || mismatches > 0) {
  fail(`${missing} missing, ${mismatches} mismatched out of ${fileNames.length} files. Bundle has been modified.`)
}

ok(`All ${fileNames.length} files match their manifest hashes`)

// 4. Print summary
console.log('')
console.log('  Bundle:      ', manifest.export_id)
console.log('  Exported at: ', manifest.exported_at)
console.log('  Clinic:      ', (manifest.clinic && manifest.clinic.name) || '(unknown)')
console.log('  Date range:  ', manifest.date_range.from, '→', manifest.date_range.to)
console.log('  Daily seals: ', manifest.seals_verified.passed, '/', manifest.seals_verified.total, 'verified at export time')
console.log('')
console.log('\x1b[32m✓ VERIFIED\x1b[0m — bundle is authentic and unmodified.')
