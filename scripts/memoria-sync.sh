#!/bin/sh
# memoria-sync: sends a repository's .memoria/ folder to a Memoria instance, where
# it lands in the project's space, reviewed. It sends the folder as merged on the
# default branch, never the working tree: the merge or pull request was the review.
#
#   memoria-sync                  in any repository with a .memoria/ folder
#
# The space is "space" in .memoria/memoria.json, or MEMORIA_SPACE. The token is
# MEMORIA_SYNC_TOKEN (the space's sync token, from Admin, Spaces), else an admin's
# MEMORIA_TOKEN or ~/.config/memoria/token. Plain git and curl: no forge, no CI.
set -eu

MEMORIA_URL="${MEMORIA_URL:-}"
: "${MEMORIA_URL:?Set MEMORIA_URL to the instance, such as https://memoria.example.com}"
token="${MEMORIA_SYNC_TOKEN:-${MEMORIA_TOKEN:-$(cat "$HOME/.config/memoria/token" 2>/dev/null || true)}}"
if [ -z "$token" ]; then
	echo "No token: set MEMORIA_SYNC_TOKEN, or save yours in ~/.config/memoria/token." >&2
	exit 1
fi
remote="${MEMORIA_REMOTE:-origin}"

git fetch --quiet "$remote"
# The default branch: origin/HEAD when the clone knows it, else as the remote says.
ref=$(git symbolic-ref --quiet --short "refs/remotes/$remote/HEAD" 2>/dev/null || true)
if [ -z "$ref" ]; then
	head=$(git ls-remote --symref "$remote" HEAD 2>/dev/null | sed -n 's#^ref: refs/heads/\([^[:space:]]*\).*#\1#p')
	ref="$remote/${head:-main}"
fi
if ! git cat-file -e "$ref:.memoria" 2>/dev/null; then
	echo "$ref has no .memoria/ folder: merge it first." >&2
	exit 1
fi
space="${MEMORIA_SPACE:-$(git show "$ref:.memoria/memoria.json" 2>/dev/null |
	sed -n 's/.*"space"[[:space:]]*:[[:space:]]*"\([a-z0-9-]*\)".*/\1/p' | head -n 1)}"
if [ -z "$space" ]; then
	echo "No space: add \"space\" to .memoria/memoria.json, or set MEMORIA_SPACE." >&2
	exit 1
fi
commit=$(git rev-parse --short "$ref")

echo "Sending .memoria/ from $ref ($commit) to $MEMORIA_URL, space $space."
git archive --format=tar "$ref:.memoria" | curl -sS --fail-with-body --data-binary @- \
	-H "Content-Type: application/x-tar" \
	-H "Authorization: Bearer $token" \
	"${MEMORIA_URL%/}/api/sync?space=$space&commit=$commit" || {
	status=$?
	echo
	exit "$status"
}
echo
