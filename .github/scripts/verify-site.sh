#!/usr/bin/env bash
# Verifies built output directories contain only expected web bundle files.
set -euo pipefail

mode="${1:?usage: verify-site.sh <standalone|site> <dir>}"
site_dir="${2:?usage: verify-site.sh <standalone|site> <dir>}"

if [[ ! -d "$site_dir" ]]; then
  echo "::error::Missing output directory: $site_dir"
  exit 1
fi

files="$(cd "$site_dir" && find . -type f | sed 's|^\./||' | sort)"

case "$mode" in
  standalone)
    if [[ "$files" != "index.html" ]]; then
      echo "::error::Unexpected standalone contents in $site_dir"
      echo "expected: index.html"
      echo "actual:   $files"
      exit 1
    fi
    echo "Standalone OK: $files"
    ;;
  site)
    has_index=0
    has_js=0
    has_css=0
    has_preview=0
    while IFS= read -r f; do
      [[ -z "$f" ]] && continue
      if [[ "$f" == "index.html" ]]; then
        has_index=1
      elif [[ "$f" =~ ^assets/[^/]+\.js$ ]]; then
        has_js=1
      elif [[ "$f" =~ ^assets/[^/]+\.css$ ]]; then
        has_css=1
      elif [[ "$f" == "social-preview.png" ]]; then
        has_preview=1
      else
        echo "::error::Unexpected file in $site_dir: $f"
        exit 1
      fi
    done <<< "$files"
    if [[ $has_index -ne 1 || $has_js -ne 1 || $has_css -ne 1 || $has_preview -ne 1 ]]; then
      echo "::error::Missing index.html, JS, CSS, or social preview in $site_dir"
      exit 1
    fi
    echo "Site OK: $(echo "$files" | tr '\n' ' ' | sed 's/ $//')"
    ;;
  *)
    echo "::error::Unknown verification mode: $mode"
    exit 1
    ;;
esac
