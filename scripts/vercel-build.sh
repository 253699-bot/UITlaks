#!/usr/bin/env bash
set -euo pipefail

quarto_version='1.12.0'
quarto_sha256='d37d4c83d772b0775299bacd9d05ed207e43f430920cd9e94d12d6297a452500'
machine_arch="$(uname -m)"

if [[ "$machine_arch" == 'x86_64' ]]; then
  quarto_arch='linux-amd64'
elif [[ "$machine_arch" == 'aarch64' || "$machine_arch" == 'arm64' ]]; then
  quarto_arch='linux-arm64'
  quarto_sha256='bfdeaae8a757b6b16827eeaecaeddb0052cdd3d5f3f3b02f4f8aef1334413570c'
else
  printf 'Unsupported Linux architecture for the pinned Quarto release: %s\n' "$machine_arch" >&2
  exit 1
fi

quarto_filename="quarto-${quarto_version}-${quarto_arch}.tar.gz"
quarto_url="https://github.com/quarto-dev/quarto-cli/releases/download/v${quarto_version}/${quarto_filename}"
quarto_cache="${XDG_CACHE_HOME:-${HOME}/.cache}/quarto"
quarto_directory="${quarto_cache}/quarto-${quarto_version}"
quarto_binary="${quarto_directory}/bin/quarto"

if [[ ! -x "$quarto_binary" ]] || [[ "$("$quarto_binary" --version 2>/dev/null || true)" != "$quarto_version" ]]; then
  temporary_directory="$(mktemp -d)"
  trap 'rm -rf "$temporary_directory"' EXIT
  archive_path="${temporary_directory}/${quarto_filename}"
  curl --fail --location --retry 3 --output "$archive_path" "$quarto_url"
  printf '%s  %s\n' "$quarto_sha256" "$archive_path" | sha256sum --check --status
  tar -xzf "$archive_path" -C "$temporary_directory"
  if [[ -d "$quarto_directory" ]]; then
    rm -rf "$quarto_directory"
  fi
  mkdir -p "$quarto_cache"
  mv "${temporary_directory}/quarto-${quarto_version}" "$quarto_directory"
  trap - EXIT
  rm -rf "$temporary_directory"
fi

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$project_root"
exec "$quarto_binary" render
