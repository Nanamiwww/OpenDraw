# OpenDraw contribution and release checks

- Keep chemistry, file-format and UI changes scoped; preserve existing test inputs and their provenance.
- Do not include personal paths, credentials, research documents, desktop captures or private test evidence in public artifacts.
- Complete implementation, documentation and relevant tests before building a release candidate.
- Freeze the candidate source inventory, source archive and executable hashes, then request an independent post-build review.
- If review causes changes, rerun affected tests, rebuild and freeze again, and obtain independent re-review before delivery.
- Rebuild from the actual source archive and compare the executable. Separate browser, Windows in-memory OLE and real Office evidence.
- Tests must not permanently change system associations or terminate unrelated Office processes. Use synthetic test inputs and isolated output directories.
