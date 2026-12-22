# @lpm.dev/neo.case Benchmarks

**Date:** December 22, 2026

**Runtime:** Node.js 24.22.1, Vitest 4.1.12

**Platform:** Apple M5 Pro, Darwin arm64

Run the benchmark suite with:

```bash
lpm install
lpm run bench
```

Results are microbenchmarks, not application latency guarantees. Operations per second vary by CPU, runtime, thermal state, and surrounding code.

## Current Performance Result

The conversion pipeline now uses:

- a pure-ASCII fast path for `camelCase` and `pascalCase` (slice-based lowercase/separator scanning and a reusable byte-buffer pipeline for uppercase/acronym/number inputs, avoiding regexes and per-character locale calls);
- linear-time Unicode/locale separator post-processing eliminating quadratic backtracking on unmatched separator runs;
- fast-path standard-locale probes (using `.toLowerCase()` / `.toUpperCase()` when the host default locale matches standard Unicode casing) and exact range classifiers for Latin-1, Cyrillic, Greek, and Combining Diacritical Marks;
- a tree-shakeable 128-byte ASCII classification table and inline ASCII loop in `split()`;
- a fused single-pass ASCII converter in `src/core/split.ts` for `snakeCase`, `kebabCase`, `constantCase`, `dotCase`, `pathCase`, `sentenceCase`, `titleCase`, and `trainCase`;
- zero-intermediate-array normalization for array inputs.

Before (`88c9096`) and after measurements were taken in separate sequential `lpm run bench` runs on the same machine and Node.js 24.22.1 runtime.

| Common input (`foo-bar-baz-qux`) | Before (`88c9096`) | After | Improvement |
|---|---:|---:|---:|
| camelCase | 2.70M | 10.79M | 4.00x |
| pascalCase | 2.46M | 9.55M | 3.88x |
| snakeCase | 7.06M | 11.24M | 1.59x |
| kebabCase | 7.13M | 10.52M | 1.47x |
| constantCase | 5.61M | 8.30M | 1.48x |
| dotCase | 7.18M | 10.43M | 1.45x |
| pathCase | 7.14M | 10.31M | 1.44x |
| sentenceCase | 5.96M | 10.60M | 1.78x |
| titleCase | 4.14M | 9.60M | 2.32x |
| trainCase | 4.14M | 9.64M | 2.33x |

Conversions from `fooBarBazQux`:

| Input (`fooBarBazQux`) | Before (`88c9096`) | After | Improvement |
|---|---:|---:|---:|
| camelCase | 1.07M | 7.35M | 6.88x |
| snakeCase | 7.09M | 8.42M | 1.19x |
| kebabCase | 7.08M | 8.27M | 1.17x |
| constantCase | 5.59M | 8.46M | 1.51x |

## camelcase@9 Comparison

neo.case preserves the `camelcase@9` API, types, and behavior. PascalCase includes the two documented Unicode capitalization corrections. All 12 benchmark pairs ran in the same `lpm run bench` invocation:

| Workload | neo.case | camelcase@9 | Comparison |
|---|---:|---:|---:|
| `foo-bar` | 18.77M | 3.72M | 5.05x faster |
| `foo_bar` | 18.08M | 3.72M | 4.86x faster |
| `FooBar` | 12.98M | 2.02M | 6.44x faster |
| `foo-bar-baz-qux` | 11.64M | 2.49M | 4.68x faster |
| `foo_bar_baz_qux` | 11.59M | 2.49M | 4.66x faster |
| Consecutive uppercase | 13.68M | 2.09M | 6.55x faster |
| Numbers | 11.25M | 1.80M | 6.26x faster |
| Array input | 10.86M | 2.55M | 4.26x faster |
| Unicode | 878K | 324K | 2.71x faster |
| Preserve uppercase option | 6.66M | 1.11M | 6.00x faster |
| 4 KiB uppercase | 40.6K | 9.09K | 4.47x faster |
| 4 KiB alternating case | 34.1K | 1.96K | 17.38x faster |

## Split Workloads

| Workload | Before (`88c9096`) | After | Improvement |
|---|---:|---:|---:|
| Separator-delimited ASCII | 11.54M | 16.09M | 1.39x |
| camelCase ASCII | 12.12M | 16.57M | 1.37x |
| Acronyms and numbers | 7.21M | 10.88M | 1.51x |
| Unicode case boundaries | 698K | 4.34M | 6.22x |
| 4 KiB uppercase | 63.0K | 126.8K | 2.01x |
| 3 KiB mixed boundaries | 56.1K | 92.0K | 1.64x |
| 3.5 KiB Unicode boundaries | 5.29K | 33.9K | 6.42x |
| 4 KiB combining-mark run | 4.29K | 76.7K | 17.87x |

The long-input workloads make algorithmic-complexity regressions visible in the standard benchmark command.

## Bundle Measurements

Measured with esbuild 0.28.1, browser ESM output, minification, tree-shaking, and gzip (level 9). The tiny call-site used to retain imports is included consistently in every measurement.

Run `lpm run size` to rebuild the package and reproduce these measurements.

| Import | Raw | Gzipped |
|---|---:|---:|
| camelCase only | 7,239 B | 3,015 B |
| snakeCase only | 5,031 B | 2,092 B |
| camel + snake + kebab | 11,214 B | 4,392 B |
| all exports | 11,775 B | 4,600 B |
| camelcase@9 only | 1,847 B | 912 B |

The dedicated ASCII fast paths, linear Unicode separator scanner, and fused delimited converter increase `camelCase only` from `1,176 B` to `3,015 B` gzip (`+1.84 KB`) and `all exports` from `2,234 B` to `4,600 B` gzip (`+2.37 KB`, zero runtime dependencies) in exchange for `2.7x–17.4x` speedups over `camelcase@9`, `1.17x–2.33x` speedups across delimited conversions, and `1.37x–17.87x` speedups across `split()`.

## Interpreting the Results

- Prefer direct conversion instead of chaining case functions.
- Both `camelCase`/`pascalCase` and delimited converters take dedicated ASCII fast paths while preserving full Unicode and locale semantics on non-ASCII or explicit-locale inputs.
- Case conversion is rarely an application bottleneck; benchmark with representative production strings before designing caches or specialized wrappers.
