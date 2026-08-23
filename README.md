# SuwenBox

A calm, fast home for discovering anime, films and web series — with honest
language labels, real episode counts, and playback that resumes itself.

## Stack
React 19 · TypeScript (strict) · Vite · React Router · CSS Modules + design tokens

## Develop (Termux)
    npm install
    npm run dev        # open http://localhost:5173 — append ?debug for the on-page console

## Quality gates
    npm run lint
    npm run build      # type-checks, then bundles to dist/

## Notes
SuwenBox is a discovery layer. It does not host or stream video; playback only
from sources you are authorized to use.
