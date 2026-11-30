#!/usr/bin/env bash
# Build Return to the Roots (s25client) for the web (WebAssembly) from the official repository.
#
#   ./build.sh [options]
#
# Steps: install Emscripten (if needed) -> clone RTTR at the requested version -> apply the patches of this
# repository -> cross-compile Boost and Lua -> compile the game -> assemble a ready-to-host folder (dist/).
# Run ./build.sh --help for the options. Details in README.md.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

RTTR_REPO="https://github.com/Return-To-The-Roots/s25client.git"
RTTR_REF="master"
WORK_DIR="${ROOT}/work"
OUT_DIR="${ROOT}/dist"
ENCODING="binary"
EMSDK_VERSION="7.0.1"
PORTS_FROM_GIT=0
CLEAN=0

usage() {
    cat <<EOF
Usage: $0 [options]

  --ref REF             RTTR version to build: branch, tag or commit (default: ${RTTR_REF})
  --repo URL            RTTR repository (default: ${RTTR_REPO})
  --work DIR            Working folder for sources, dependencies and build (default: ./work)
  --out DIR             Output folder to put on a web server (default: ./dist)
  --encoding ENC        Data parts as 'binary' (normal web servers, default) or 'base64' (text-only hosts)
  --emsdk VERSION       Emscripten version installed when emcc is not available (default: ${EMSDK_VERSION})
  --ports-from-git      Fetch the Emscripten ports (SDL2, SDL2_mixer, zlib, bzip2) with git instead of
                        archive downloads (for networks blocking codeload.github.com). Emscripten ${EMSDK_VERSION} only.
  --clean               Delete the RTTR sources and the build folder first (keeps Boost/Lua and emsdk)
  -h, --help            Show this help
EOF
}

while [ $# -gt 0 ]; do
    case "$1" in
        --ref) RTTR_REF="$2"; shift 2 ;;
        --repo) RTTR_REPO="$2"; shift 2 ;;
        --work) WORK_DIR="$(realpath -m "$2")"; shift 2 ;;
        --out) OUT_DIR="$(realpath -m "$2")"; shift 2 ;;
        --encoding) ENCODING="$2"; shift 2 ;;
        --emsdk) EMSDK_VERSION="$2"; shift 2 ;;
        --ports-from-git) PORTS_FROM_GIT=1; shift ;;
        --clean) CLEAN=1; shift ;;
        -h|--help) usage; exit 0 ;;
        *) echo "Unknown option: $1"; usage; exit 1 ;;
    esac
done

SRC_DIR="${WORK_DIR}/s25client"
DEPS_DIR="${WORK_DIR}/deps"
BUILD_DIR="${WORK_DIR}/build"

step() { printf '\n\033[1;33m==> %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }

# ---------------------------------------------------------------------------------------------------------------
step "Checking required tools"
missing=()
for tool in git cmake ninja python3 curl tar xz msgfmt; do
    command -v "$tool" >/dev/null || missing+=("$tool")
done
[ ${#missing[@]} -eq 0 ] || die "Missing tools: ${missing[*]}
On Debian/Ubuntu: sudo apt install git cmake ninja-build python3 curl xz-utils gettext"
mkdir -p "${WORK_DIR}"

# ---------------------------------------------------------------------------------------------------------------
step "Emscripten"
if ! command -v emcc >/dev/null; then
    EMSDK_DIR="${WORK_DIR}/emsdk"
    [ -d "${EMSDK_DIR}" ] || git clone --depth 1 https://github.com/emscripten-core/emsdk.git "${EMSDK_DIR}"
    "${EMSDK_DIR}/emsdk" install "${EMSDK_VERSION}"
    "${EMSDK_DIR}/emsdk" activate "${EMSDK_VERSION}"
    # shellcheck disable=SC1091
    source "${EMSDK_DIR}/emsdk_env.sh" >/dev/null
fi
echo "Using $(emcc --version | head -n1)"

if [ "${PORTS_FROM_GIT}" -eq 1 ]; then
    step "Fetching Emscripten ports with git"
    cache="$(em-config CACHE)/ports"
    mkdir -p "${cache}"
    seed_port() { # name subdir git-url tag archive-url
        local name=$1 subdir=$2 url=$3 tag=$4 archive=$5
        [ -f "${cache}/${name}/.emscripten_url" ] && return
        mkdir -p "${cache:?}/${name:?}"
        git clone -q --depth 1 -b "${tag}" "${url}" "${cache}/${name}/${subdir}"
        rm -rf "${cache:?}/${name:?}/${subdir:?}/.git"
        echo "${archive}" > "${cache}/${name}/.emscripten_url"
    }
    seed_port bzip2 bzip2-1.0.6 https://github.com/emscripten-ports/bzip2.git 1.0.6 \
        https://github.com/emscripten-ports/bzip2/archive/1.0.6.zip
    seed_port zlib zlib-1.4 https://github.com/madler/zlib.git v1.3.1 \
        https://github.com/madler/zlib/archive/refs/tags/v1.4.tar.gz
    seed_port sdl2 SDL-release-2.32.10 https://github.com/libsdl-org/SDL.git release-2.32.10 \
        https://github.com/libsdl-org/SDL/archive/release-2.32.10.zip
    seed_port sdl2_mixer SDL_mixer-release-2.8.0 https://github.com/libsdl-org/SDL_mixer.git release-2.8.0 \
        https://github.com/libsdl-org/SDL_mixer/archive/release-2.8.0.zip
fi

# ---------------------------------------------------------------------------------------------------------------
step "Getting RTTR (${RTTR_REF}) from ${RTTR_REPO}"
if [ "${CLEAN}" -eq 1 ]; then
    rm -rf "${SRC_DIR:?}" "${BUILD_DIR:?}"
fi
if [ ! -d "${SRC_DIR}/.git" ]; then
    git clone --filter=blob:none "${RTTR_REPO}" "${SRC_DIR}"
fi
git -C "${SRC_DIR}" am --abort >/dev/null 2>&1 || true
git -C "${SRC_DIR}" fetch --tags origin
# Accept branch names (use the remote state), tags and commits
if git -C "${SRC_DIR}" rev-parse --verify -q "origin/${RTTR_REF}^{commit}" >/dev/null; then
    target="origin/${RTTR_REF}"
else
    target="${RTTR_REF}"
fi
git -C "${SRC_DIR}" checkout -q --force --detach "${target}"
git -C "${SRC_DIR}" clean -qfdx -e /build-wasm
git -C "${SRC_DIR}" submodule sync --recursive
git -C "${SRC_DIR}" submodule update --init --recursive --force --filter=blob:none
git -C "${SRC_DIR}/external/libutil" am --abort >/dev/null 2>&1 || true
git -C "${SRC_DIR}/external/libutil" clean -qfdx
RTTR_VERSION="$(git -C "${SRC_DIR}" log -1 --format='%H (%ad) %s' --date=short)"
echo "RTTR at ${RTTR_VERSION}"

# ---------------------------------------------------------------------------------------------------------------
step "Applying the WebAssembly patches"
apply_patches() { # repo-dir patch-dir
    local repo=$1 dir=$2
    local patches=("${dir}"/*.patch)
    if ! git -C "${repo}" -c user.name="RTTR web build" -c user.email="rttr-web@localhost" \
        am --3way --keep-cr -q "${patches[@]}"; then
        git -C "${repo}" am --abort >/dev/null 2>&1 || true
        die "The patches in ${dir} do not apply to this RTTR version (${RTTR_REF}).
The RTTR code changed in the same places. Update the patches (see README.md, section « Quand RTTR évolue »)
or build a version they apply to, e.g. --ref $(cat "${ROOT}/patches/BASE_COMMIT" 2>/dev/null || echo '<commit>')."
    fi
    echo "Applied ${#patches[@]} patches to $(basename "${repo}")"
}
apply_patches "${SRC_DIR}/external/libutil" "${ROOT}/patches/libutil"
apply_patches "${SRC_DIR}" "${ROOT}/patches/s25client"

# ---------------------------------------------------------------------------------------------------------------
step "Compiling dependencies and the game (takes a while the first time)"
"${SRC_DIR}/tools/web/build.sh" "${DEPS_DIR}" "${BUILD_DIR}"

# ---------------------------------------------------------------------------------------------------------------
step "Packaging the web folder"
python3 "${ROOT}/tools/package_web.py" --bin "${BUILD_DIR}/bin" --out "${OUT_DIR}" --encoding "${ENCODING}"
echo "RTTR ${RTTR_VERSION}" > "${OUT_DIR}/VERSION.txt"
echo "Patched with RTTR_webassembly $(git -C "${ROOT}" rev-parse --short HEAD 2>/dev/null || echo '(no git)')" >> "${OUT_DIR}/VERSION.txt"

cat <<EOF

Done: ${OUT_DIR}
Test it locally:   python3 -m http.server -d "${OUT_DIR}" 8080   then open http://localhost:8080/
EOF
