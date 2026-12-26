#!/usr/bin/env bash
# =============================================================================
# Prometheus Dotfiles — Bootstrap
# curl -fsSL https://dotfiles.rafay99.com/install.sh | bash
# =============================================================================
set -e

REPO="https://github.com/rafay99-epic/dotfiles.git"
TARGET="$HOME/dotfiles"

# ── Colors ────────────────────────────────────────────────────────────────────
if [[ -t 1 ]]; then
  GREEN='\033[0;32m'; BLUE='\033[0;34m'; YELLOW='\033[0;33m'
  BOLD='\033[1m'; RESET='\033[0m'
else
  GREEN=''; BLUE=''; YELLOW=''; BOLD=''; RESET=''
fi

echo ""
echo -e "${BOLD}╭──────────────────────────────────────────────╮${RESET}"
echo -e "${BOLD}│       Prometheus Dotfiles — Bootstrap        │${RESET}"
echo -e "${BOLD}│       dotfiles.rafay99.com                   │${RESET}"
echo -e "${BOLD}╰──────────────────────────────────────────────╯${RESET}"
echo ""

# ── Require git ───────────────────────────────────────────────────────────────
# A new Mac has a `git` command that only opens the Command Line Tools
# installer, so check for the tools themselves.
if ! xcode-select -p &>/dev/null; then
  echo -e "  ${BLUE}→${RESET}  Installing Apple's Command Line Tools. This takes a few minutes."
  echo -e "     Type your Mac password when asked. Nothing shows while you type."
  # softwareupdate only lists the tools while this file exists. Homebrew's own
  # installer does the same. No stdin: ours is the rest of this script.
  CLT_FLAG="/tmp/.com.apple.dt.CommandLineTools.installondemand.in-progress"
  touch "$CLT_FLAG"
  # The list can be empty at first on a Mac that has only just started, so try again.
  for _ in 1 2 3 4 5 6; do
    CLT="$(softwareupdate -l 2>/dev/null </dev/null | sed -n 's/^\* Label: \(Command Line Tools.*\)/\1/p' | sort -V | tail -1)"
    if [[ -n "$CLT" ]]; then break; fi
    sleep 10
  done
  if [[ -n "$CLT" ]]; then sudo softwareupdate -i "$CLT" </dev/null || true; fi
  rm -f "$CLT_FLAG"
fi

# Fall back to Apple's own window.
if ! xcode-select -p &>/dev/null; then
  xcode-select --install 2>/dev/null || true
  echo -e "  ${YELLOW}Click Install in the window that opened (it can be behind this one). Press Enter here when it is done.${RESET}"
  read -r </dev/tty
  if ! xcode-select -p &>/dev/null; then
    echo -e "  ${YELLOW}Command Line Tools are still missing. Run this command again once they are installed.${RESET}"
    exit 1
  fi
fi

# ── Clone or update ───────────────────────────────────────────────────────────
if [[ -d "$TARGET/.git" ]]; then
  echo -e "  ${BLUE}→${RESET}  Dotfiles already cloned — pulling latest..."
  git -C "$TARGET" pull --ff-only
else
  echo -e "  ${BLUE}→${RESET}  Cloning dotfiles into ~/dotfiles..."
  git clone "$REPO" "$TARGET"
fi

echo -e "  ${GREEN}✓${RESET}  Repo ready at ~/dotfiles"
echo ""

# ── Hand off to install.sh ────────────────────────────────────────────────────
# Our stdin is this script, not the keyboard. The installer switches to the terminal.
bash "$TARGET/install.sh"
