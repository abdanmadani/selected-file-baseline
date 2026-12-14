# Selected File Baseline

A small, local-first command-line tool for checking whether explicitly selected project files still match a recorded baseline during human or AI-assisted development.

**Status:** early-stage developer preview ([v0.1.0](https://github.com/abdanmadani/selected-file-baseline/releases/tag/v0.1.0), 14 December 2026). Feedback and real-world workflow evaluation are welcome.

## Why this exists

An AI-assisted development session may change an approved design specification, handoff document or other important file. Git already tracks versions, but an explicit file allowlist and a separate baseline can provide a lightweight check independent of staging and commit status. Selected File Baseline detects changes; it does not establish whether they are desirable or enforce approval.

## Quickstart

Requires Node.js 22 or later. No third-party dependencies, network services, API keys or telemetry.

From the unpacked source directory:

```sh
npm ci --offline
npm run build
npm test
npm install -g .
```

Then, in a project root containing `README.md` and `DESIGN.md`:

```sh
selected-file-baseline init README.md DESIGN.md
# Review selected-file-baseline.json before proceeding.
selected-file-baseline snapshot
selected-file-baseline check
selected-file-baseline report --format json
```

Or run the tool without installing it: `node /absolute/path/to/selected-file-baseline/src/cli.js --help`.

For a disposable demonstration, see [examples](examples/README.md).

## Commands

| Command | Description |
| --- | --- |
| `init [file ...]` | Create `selected-file-baseline.json` with explicit relative paths; defaults to `README.md`. Never overwrites existing configuration. |
| `snapshot [--force]` | Record the SHA-256 hashes of the selected files. All must exist. An existing baseline requires explicit `--force` replacement. |
| `check` | Compare the selected files against the recorded baseline; prints a text report. |
| `report [--format markdown\|json]` | Emit the same comparison as Markdown (default) or JSON. Redirect stdout to a file if needed. |
| `--help`, `--version` | Display CLI information. |

Check/report exit codes: `0` for unchanged, `1` for differences, `2` for errors. Init and snapshot return `0` on success or `2` on error.

### Example configuration

```json
{
  "version": 1,
  "files": ["AGENTS.md", "DESIGN.md", "README.md"]
}
```

The separate `.selected-file-baseline-baseline.json` contains sorted paths and SHA-256 hashes of file bytes, not the contents. Reports distinguish unchanged, modified, missing, added-to-config and removed-from-config paths. `added` indicates a new configuration entry; it does not assert that the file exists. Review all config changes before replacing a baseline.

## Boundaries

- No automatic file restoration, modifications to tracked files, Git integration, visual comparison, or LLM integration.
- Explicit individual files only; no glob patterns or directory recursion.
- Symbolic links, absolute paths, parent traversal, duplicate paths, `.git` and tool state files are rejected. Use forward slashes in nested paths.
- This is a change detector, not a security boundary, signed approval system or tamper-proof audit log. Run in a trusted, quiescent workspace; concurrent file changes may cause inconsistent results. Large files are read into memory.
- Avoid tracking credentials and confidential files. Even path names and hashes can be sensitive. Review baseline and reports before sharing them.
- Locally tested on Linux with Node.js 22; cross-platform behaviour is not independently verified.

## Contributing and licence

See [CONTRIBUTING.md](CONTRIBUTING.md), [ROADMAP.md](ROADMAP.md) and [SECURITY.md](SECURITY.md).

Licensed under the [MIT License](LICENSE).
