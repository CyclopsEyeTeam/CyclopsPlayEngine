# Cyclops Git Baseline

Date: 2026-09-06 (Europe/London)

## Repository boundary

The Git root is the top-level `cyclopsplayengine/` directory. This preserves:

- the current canonical engine at
  `cyclops-play-engine-integrity-v0.1/cyclops-engine/`;
- current source, validation, specifications, authored Map/Scene/Motion content,
  development tools, and ZiloPlayer integration;
- the earlier `cyclops-engine-v0.1.1/` source snapshots and milestone archives;
- the original integrity archive and top-level architecture/handoff records.

Historical ZIPs are deliberately tracked. They are small, irreplaceable source
milestones rather than reproducible build output.

## Canonical executable baseline

The complete browser gate was run fresh from
`cyclops-play-engine-integrity-v0.1/cyclops-engine/validation/all.html`.

- assertion pages: 28
- checks: 1069
- failures: 0
- result: canonical green

The current creation milestone is Ordinary Cargo Handoff v1, which proves that
Spatial Commit is general across both DrawPlayer movement and an unrelated
compound world mechanism.

## Privacy and portability audit

Before staging, the working tree and every included ZIP archive were checked for
secret-bearing filenames, private-key material, common API-token formats,
credential assignments, passwords, and `.env` files. No sensitive material was
found.

Three retained documents contain explicit `/home/tom/...` paths. They are
historical provenance references to the canonical foundation specification and
the original DrawPlayer source, not secrets or live runtime dependencies:

- `cyclops-play-engine-integrity-v0.1/cyclops-engine/CYCLOPS-FOUNDATION-EXECUTION.md`
- `cyclops-play-engine-integrity-v0.1/cyclops-engine/ORIGINAL-DRAWPLAYER-MIGRATION.md`
- `cyclops-play-engine-integrity-v0.1/cyclops-engine/CHANGELOG.md`

## Ignore boundary

`.gitignore` excludes only secrets/local configuration, installed dependencies,
virtual environments, reproducible build/test output, caches, logs, and temporary
editor/OS files. It does not exclude authored assets, MapData, project JSON,
validation fixtures, specifications, source snapshots, or milestone archives.

## Milestone history

Baseline commit: `Cyclops Play Engine — canonical green baseline`

Annotated milestone tag: `cyclops-spatial-commit-v1`

No remote was contacted while establishing this local baseline.
