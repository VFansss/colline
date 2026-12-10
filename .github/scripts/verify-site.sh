#!/usr/bin/env bash
# Fails unless the built site directory contains strictly the standalone index.html.
set -euo pipefail

site_dir="${1:?usage: verify-site.sh <site_dir>}"
expected="index.html"
actual="$(cd "$site_dir" && find . -type f | sed 's|^\./||' | sort | tr '\n' ' ' | sed 's/ $//')"

if [[ "$actual" != "$expected" ]]; then
  echo "::error::Unexpected site contents in $site_dir"
  echo "expected: $expected"
  echo "actual:   $actual"
  exit 1
fi
echo "Site OK: $actual"
