<!--
    telax-client
    README.md    2026-12-31
     ______     __  __     ______     ______     __     __
    /\  ___\   /\ \_\ \   /\  ___\   /\___  \   /\ \  _ \ \
    \ \___  \  \ \  __ \  \ \  __\   \/_/  /__  \ \ \/ ".\ \
     \/\_____\  \ \_\ \_\  \ \_____\   /\_____\  \ \__/".~\_\
      \/_____/   \/_/\/_/   \/_____/   \/_____/   \/_/   \/_/.com

    @link    : https://github.com/shezw/telax-client
    @author  : shezw
    @email   : hello@shezw.com
-->

# telax-client

Cross-platform **TelaX Studio** desktop workbench featuring the `72px` Pixel-Keycap Function Bar, unified `16×16` integer-grid pixel-art SVG icon engine, multi-device GPU fleet monitor, hover-scrubbing virtualized asset browser, and the dual-track `window.TelaHost` bridge.

## Supported Desktop Client Targets (6 Targets)

- **macOS**: `x64`, `arm64`
- **Windows**: `x64`, `arm64`
- **Linux**: `x64`, `arm64`

## Dual-Track Host Isolation (`ui/host_bridge.js`)

Business UI code never invokes `window.__TAURI__` directly. All native capabilities route through `window.TelaHost`:
1. **Primary Production Track**: Tauri v2 (`src-tauri/`) with local LRU CAS cache, zero-copy hardlink export, and `telax-pair://` deep-link pairing.
2. **Drop-in Replacement Track**: **Aster** C11 runtime (`window.aster.studio` + `.astp` streaming bundle).
3. **Browser Fallback Track**: Standard Web APIs when opening a Hub endpoint directly.
