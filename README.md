# reprotrack-verify

Independent mirror of the ReproTrack export-bundle public key and the offline verifier script.

**Operational app:** [reprotrack.ca](https://reprotrack.ca)
**This mirror:** [xponential-design.github.io/reprotrack-verify](https://xponential-design.github.io/reprotrack-verify/)

## Why this repo exists

ReproTrack signs every export bundle with an Ed25519 private key. The matching public key — needed to verify those bundles — is published at `reprotrack.ca/verify/pubkey`.

But that public-key endpoint is served from the same Vercel deployment that signed the bundle. An attacker who compromised the production stack could publish a fake "current" key there, and any auditor cross-referencing the bundled verifier against `reprotrack.ca/verify/pubkey` would see them match — but both fake.

This mirror solves that. The public key + offline verifier live on **GitHub Pages**, which means:

- **Different infrastructure provider** — GitHub Pages runs on Microsoft/GitHub infra, separate from Vercel.
- **Different credentials** — pushing to this repo requires GitHub auth, separate from Vercel deployment credentials.
- **Different DNS provider** — this mirror's domain is on GitHub's authoritative DNS.

An auditor verifying a ReproTrack export bundle can now compare **three** sources of the public key:

1. The key baked into the bundled `verify.mjs`
2. `reprotrack.ca/verify/pubkey` (production endpoint)
3. `pubkey.pem` on this mirror

If all three match, the verifier is genuine.

If any one differs, one of the publishing surfaces has been tampered with — pause verification and investigate.

## Files

| File | Purpose |
|---|---|
| `pubkey.pem` | The Ed25519 public key in PEM format. |
| `verify.mjs` | Standalone offline verifier (Node 20+, zero npm dependencies). Same key baked in. |
| `index.html` | Human-readable landing page explaining the cross-reference protocol. |

## How to verify a ReproTrack export bundle

```bash
unzip reprotrack-export-*.zip
cd reprotrack-export-*
node verify.mjs
```

`verify.mjs` ships **inside** every export bundle the clinic gives you. The copy in this repo is a backup — if for any reason the bundled `verify.mjs` is missing or you don't trust it, you can run this mirror's copy from outside the bundle directory and pass the bundle path as `__dirname`.

## Updating this mirror

The public key in this repo only changes if ReproTrack rotates the signing key. That's a deliberate, announced event — never silent. When it happens:

1. The new key is published at `reprotrack.ca/verify/pubkey` first.
2. A signed announcement (using the OLD key) is published on this repo and on reprotrack.ca.
3. Bundles signed after the rotation use the new key; bundles signed before still verify against the old key.

Past public keys are preserved in `archive/` for verifying older bundles.

## License

This mirror exists as a verification anchor — content here is permitted to be redistributed and republished by anyone for the purpose of independently verifying ReproTrack export bundles.
