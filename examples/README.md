# Disposable example

Install the CLI from the source directory using the quickstart. Then run this in a POSIX shell:

```sh
mkdir selected-file-baseline-demo
cd selected-file-baseline-demo
printf 'Approved design\n' > DESIGN.md
printf 'Project documentation\n' > README.md
selected-file-baseline init DESIGN.md README.md
selected-file-baseline snapshot
selected-file-baseline check
printf 'Revised design\n' > DESIGN.md
selected-file-baseline check
selected-file-baseline report --format json
```

The first check exits 0. After editing DESIGN.md the second check and report exit 1. README.md stays unchanged. If the change is approved, run `selected-file-baseline snapshot --force` and then `selected-file-baseline check` again. Delete the disposable directory when finished.
