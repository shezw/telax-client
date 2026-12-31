/*
    telax-client
    ui/app.js    2026-12-31
     ______     __  __     ______     ______     __     __
    /\  ___\   /\ \_\ \   /\  ___\   /\___  \   /\ \  _ \ \
    \ \___  \  \ \  __ \  \ \  __\   \/_/  /__  \ \ \/ ".\ \
     \/\_____\  \ \_\ \_\  \ \_____\   /\_____\  \ \__/".~\_\
      \/_____/   \/_/\/_/   \/_____/   \/_____/   \/_/   \/_/.com

    @link    : https://github.com/shezw/telax-client
    @author  : shezw
    @email   : hello@shezw.com
*/

(() => {
  "use strict";

  const DOMAINS = [
    { idx: "01", key: "video", label: "视频", icon: "video" },
    { idx: "02", key: "image", label: "图像", icon: "image" },
    { idx: "03", key: "pose3d", label: "姿态", icon: "pose3d" },
    { idx: "04", key: "mesh3d", label: "低模", icon: "mesh3d" },
    { idx: "05", key: "audio", label: "配音", icon: "audio" },
    { idx: "06", key: "llm", label: "LLM", icon: "llm" },
    { idx: "07", key: "assets", label: "资产", icon: "assets" },
    { idx: "08", key: "batch", label: "批处理", icon: "batch" },
    { idx: "09", key: "qa", label: "审查", icon: "qa" }
  ];

  const px = (name, sz) => (window.pxIcon ? window.pxIcon(name, sz) : "");
  const $ = (id) => document.getElementById(id);

  function mountHeader() {
    $("brandIcon").innerHTML = px("grid", 20);
    $("icAddNode").innerHTML = px("plus", 20);
    $("stageReticle").innerHTML = px("target", 32);
    const rt = window.TelaHost ? window.TelaHost.runtimeKind().toUpperCase() : "WEB";
    $("hostRuntimeTag").textContent = `HOST // ${rt}`;

    const nav = $("domainNav");
    nav.innerHTML = DOMAINS.map((d, i) => `
      <button class="keycap ${i === 0 ? "active" : ""}" type="button" data-dom="${d.key}">
        <span class="idx">${d.idx}</span>
        ${px(d.icon, 20)}
        <span>${d.label}</span>
      </button>
    `).join("");
    nav.querySelectorAll(".keycap").forEach((btn) => {
      btn.onclick = () => {
        nav.querySelectorAll(".keycap").forEach((b) => b.classList.toggle("active", b === btn));
      };
    });
  }

  // Constant-DOM Virtualized Asset List (renders only visible ~18 rows out of 10,000 items for Tauri & Aster 120fps)
  function mountVirtualizedAssets() {
    const TOTAL = 10000;
    const ROW_H = 56;
    const vp = $("virtualAssetViewport");
    const spacer = $("virtualAssetSpacer");
    const layer = $("virtualAssetLayer");
    spacer.style.height = `${TOTAL * ROW_H}px`;

    const renderWindow = () => {
      const scrollTop = vp.scrollTop;
      const viewH = vp.clientHeight || 720;
      const first = Math.max(0, Math.floor(scrollTop / ROW_H) - 2);
      const last = Math.min(TOTAL - 1, Math.ceil((scrollTop + viewH) / ROW_H) + 2);
      const rows = [];
      for (let i = first; i <= last; i++) {
        const kind = i % 3 === 0 ? "VIDEO · 206 RANGE" : (i % 3 === 1 ? "GLB · 6K LOWPOLY" : "IMAGE · WEBP");
        rows.push(`
          <div class="vlist-row" style="top:${i * ROW_H + 4}px;">
            <div>
              <div style="color:var(--text);">shot_${String(i + 1).padStart(5, "0")}.mp4</div>
              <div style="font-size:9.5px;color:var(--text-muted);">${kind} · SCRUB READY</div>
            </div>
            <span style="color:var(--accent);">A</span>
          </div>
        `);
      }
      layer.innerHTML = rows.join("");
    };
    vp.addEventListener("scroll", renderWindow, { passive: true });
    renderWindow();
  }

  async function syncFleetFromHub() {
    const base = ($("hubEndpointInput").value || "").replace(/\/+$/, "");
    const listEl = $("fleetList");
    try {
      const res = await fetch(`${base}/api/v1/nodes`);
      const env = await res.json();
      const nodes = Array.isArray(env.data) ? env.data : [];
      $("fleetCount").textContent = `${nodes.length} ONLINE`;
      const sel = $("targetNodeSelect");
      sel.innerHTML = `<option value="">TARGET: AUTO (CAPABILITY + VRAM ROUTER)</option>` +
        nodes.map((n) => `<option value="${n.ID}">PIN: ${n.Name} (${n.OS}-${n.Arch})</option>`).join("");

      if (!nodes.length) {
        listEl.innerHTML = `<div class="node-card" style="color:var(--text-muted);">当前暂无已配对算力子设备，点击右上角「配对设备」生成 6 位口令与二维码。</div>`;
        return;
      }
      listEl.innerHTML = nodes.map((n) => `
        <div class="node-card">
          <div style="display:flex;justify-content:space-between;color:var(--accent);font-weight:700;">
            <span>${n.Name}</span>
            <span>${n.OS}/${n.Arch}</span>
          </div>
          <div style="color:var(--text-dim);margin-top:4px;">P2P SEEDER: ${n.SeedingEnabled ? "ON (" + n.SeedingQuotaGB + "GB)" : "OFF"}</div>
          <div style="color:var(--text-muted);font-size:10px;margin-top:3px;">CAPS: ${(n.Capabilities || []).join(", ")}</div>
        </div>
      `).join("");
    } catch (err) {
      listEl.innerHTML = `<div class="node-card" style="color:var(--warn);">未连接 Hub (${base})：可先运行 telax-hub serve</div>`;
    }
  }

  async function openInviteModal() {
    const base = ($("hubEndpointInput").value || "").replace(/\/+$/, "");
    $("inviteModal").classList.add("open");
    try {
      const res = await fetch(`${base}/api/v1/invites`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "node", max_uses: 3 })
      });
      const env = await res.json();
      if (env && env.data) {
        $("invitePinText").textContent = env.data.pin_display;
        $("inviteUrlInput").value = env.data.pages_url;
        $("inviteQrBox").innerHTML = env.data.pixel_svg_qr;
      }
    } catch (_) {
      $("invitePinText").textContent = "HUB OFFLINE";
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    mountHeader();
    mountVirtualizedAssets();
    $("btnSyncHub").onclick = syncFleetFromHub;
    $("btnAddDevice").onclick = openInviteModal;
    $("btnCloseInvite").onclick = () => $("inviteModal").classList.remove("open");

    if (window.TelaHost) {
      const paired = await window.TelaHost.consumePairingPayload();
      if (paired && paired.hubEndpoints && paired.hubEndpoints[0]) {
        $("hubEndpointInput").value = `http://${paired.hubEndpoints[0]}`;
      }
    }
    syncFleetFromHub();
  });
})();
