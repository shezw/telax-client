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
    { idx: "01", key: "video", label: "视频", icon: "video", defaultScene: "video_swap" },
    { idx: "02", key: "image", label: "图像", icon: "image", defaultScene: "image_t2i" },
    { idx: "03", key: "pose3d", label: "姿态", icon: "pose3d", defaultScene: "image_pose_director" },
    { idx: "04", key: "mesh3d", label: "低模", icon: "mesh3d", defaultScene: "mesh_3d" },
    { idx: "05", key: "audio", label: "配音", icon: "audio", defaultScene: "audio_tts" },
    { idx: "06", key: "llm", label: "LLM", icon: "llm", full: "wsLlm" },
    { idx: "07", key: "assets", label: "资产", icon: "assets", full: "wsAssets" },
    { idx: "08", key: "batch", label: "批处理", icon: "batch", full: "wsBatch" },
    { idx: "09", key: "review", label: "审查", icon: "qa", full: "wsReview" }
  ];

  const SUB_SCENES = {
    video: [
      { scene: "video_swap", code: "SWAP", label: "动作换人", icon: "swap", cap: "tela_h3_video" },
      { scene: "video_i2v", code: "I2V", label: "首尾帧", icon: "video", cap: "tela_h3_video" },
      { scene: "video_multiref", code: "MREF", label: "多图参考", icon: "multiref", cap: "tela_h3_video" },
      { scene: "video_t2v", code: "T2V", label: "文生视频", icon: "t2v", cap: "tela_h3_video" },
      { scene: "video_upscale", code: "VSR", label: "超分修复", icon: "upscale", cap: "tela_h3_video" },
      { scene: "video_merge", code: "MERGE", label: "无损拼合", icon: "merge", cap: "video_merge" }
    ],
    image: [
      { scene: "image_t2i", code: "T2I", label: "文生图", icon: "image", cap: "tela_h3_image" },
      { scene: "image_edit", code: "EDIT", label: "局部重绘", icon: "edit", cap: "tela_h3_image" },
      { scene: "image_charsheet", code: "SHEET", label: "多视图设定表", icon: "charsheet", cap: "tela_h3_image" }
    ],
    pose3d: [
      { scene: "image_pose_director", code: "POSE3D", label: "3D 骨骼机位导演", icon: "pose3d", cap: "tela_h3_image" }
    ],
    mesh3d: [
      { scene: "mesh_3d", code: "LOWPOLY", label: "游戏低模与贴图烘焙", icon: "mesh3d", cap: "mesh3d_hy3d" }
    ],
    audio: [
      { scene: "audio_tts", code: "TTS", label: "MOSS 语音克隆", icon: "audio", cap: "moss_tts" }
    ]
  };

  const savedTheme = (localStorage.getItem("telax_theme") || "e").toLowerCase();
  const initTheme = ["e", "b", "d"].includes(savedTheme) ? savedTheme : "e";
  document.documentElement.dataset.theme = initTheme;

  const state = {
    theme: initTheme,
    hubBase: window.location.protocol.startsWith("http") ? window.location.origin : "http://127.0.0.1:8788",
    role: "owner",
    projectId: "proj_default",
    domain: "video",
    scene: "video_swap",
    meshPreset: "char_6k",
    nodes: [],
    packs: [],
    assets: [],
    jobs: [],
    batches: [],
    pipelines: [],
    reviewItems: [],
    selectedPipelineId: "",
    selectedReviewItemId: "",
    selectedAssetId: "",
    bench10k: false,
    inviteRole: "node",
    vramHistory: [18, 20, 22, 21, 23, 22],
    progHistory: [0, 0, 0, 0, 0, 0],
    viewport3d: null
  };

  const $ = (id) => document.getElementById(id);
  const px = (name, sz = 14) => (window.themeIcon ? window.themeIcon(name, sz) : (window.pxIcon ? window.pxIcon(name, sz) : ""));

  function toast(msg) {
    const el = $("toastBanner");
    if (!el) return;
    el.textContent = msg;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.textContent = ""; }, 3600);
  }

  async function api(path, opts = {}) {
    const headers = Object.assign({
      "Content-Type": "application/json",
      "X-Studio-Role": state.role
    }, opts.headers || {});
    const res = await fetch(`${state.hubBase}${path}`, Object.assign({}, opts, { headers }));
    const env = await res.json();
    if (env.code !== "OK") {
      throw new Error(`[${env.code}] ${env.msg}`);
    }
    return env.data;
  }

  function mountStaticIcons() {
    $("brandEmblem").innerHTML = px("terminal", 22);
    $("icCmdK").innerHTML = px("upscale", 20);
    $("icPairNode").innerHTML = px("plus", 20);
    $("icRefresh").innerHTML = px("refresh", 20);
    $("icPurgeVram").innerHTML = px("purge", 20);
    $("icTelGpu").innerHTML = px("gpu", 11);
    $("icTelP2P").innerHTML = px("server", 11);
    $("icTelQueue").innerHTML = px("batch", 11);
    $("icTelCas").innerHTML = px("disk", 11);
    $("icDryRun").innerHTML = px("terminal", 12);
    $("icPlay").innerHTML = px("play", 12);
    $("icGrid").innerHTML = px("grid", 11);
    $("icCopy").innerHTML = px("copy", 11);

    const rt = window.TelaHost ? window.TelaHost.runtimeKind().toUpperCase() : "WEB";
    $("hostRuntimeLabel").textContent = `HOST:${rt} // v1.0`;
    renderSkinSwitcher();
  }

  function renderSkinSwitcher() {
    const box = $("skinSwitchBox");
    if (!box) return;
    const skins = [
      { key: "e", label: "E 矩阵", color: "#c4f82a" },
      { key: "b", label: "B 清透", color: "#ff5520" },
      { key: "d", label: "D 玻璃", color: "#10b981" }
    ];
    box.innerHTML = skins.map((s) => `
      <button class="skin-btn ${state.theme === s.key ? "active" : ""}" type="button" data-skin="${s.key}">
        <span class="skin-dot" style="background:${state.theme === s.key ? "currentColor" : s.color};"></span>
        <span>${s.label}</span>
      </button>
    `).join("");
    box.querySelectorAll("[data-skin]").forEach((b) => {
      b.onclick = () => {
        state.theme = b.dataset.skin;
        document.documentElement.dataset.theme = state.theme;
        try { localStorage.setItem("telax_theme", state.theme); } catch (_) {}
        mountStaticIcons();
        renderTopDomains();
        renderSubNav();
        if (state.viewport3d) requestAnimationFrame(() => state.viewport3d.draw());
      };
    });
  }

  function renderTopDomains() {
    const pendingReview = state.reviewItems.filter((x) => x.grade !== "A").length;
    $("domainBar").innerHTML = DOMAINS.map((d) => {
      let badge = "";
      if (d.key === "batch" && state.batches.length > 0) {
        badge = `<span class="k-badge">${state.batches.length}</span>`;
      } else if (d.key === "review" && pendingReview > 0) {
        badge = `<span class="k-badge">${pendingReview}</span>`;
      }
      return `
        <button class="keycap ${state.domain === d.key ? "active" : ""}" type="button" data-domain="${d.key}">
          <span class="k-idx">${d.idx}</span>
          ${badge}
          ${px(d.icon, 20)}
          <span>${d.label}</span>
        </button>
      `;
    }).join("");

    $("domainBar").querySelectorAll(".keycap").forEach((btn) => {
      btn.onclick = () => switchDomain(btn.dataset.domain);
    });
  }

  function switchDomain(domKey) {
    const spec = DOMAINS.find((d) => d.key === domKey) || DOMAINS[0];
    state.domain = spec.key;
    if (spec.defaultScene) {
      state.scene = spec.defaultScene;
    }
    renderTopDomains();
    renderSubNav();

    const isCreation = !spec.full;
    $("creationShell").style.display = isCreation ? "grid" : "none";
    ["wsLlm", "wsAssets", "wsBatch", "wsReview"].forEach((id) => {
      $(id).classList.toggle("active", spec.full === id);
    });

    if (isCreation) {
      syncCreationPanels();
    } else if (spec.key === "assets") {
      renderFleetAdmin();
      renderVirtualizedList($("catVirtualViewport"), $("catVirtualSpacer"), $("catVirtualLayer"));
    } else if (spec.key === "batch") {
      renderBatchRuns();
    } else if (spec.key === "review") {
      renderReviewWorkspace();
    }
  }

  function renderSubNav() {
    const subs = SUB_SCENES[state.domain] || [];
    const box = $("subNavTabs");
    if (!subs.length) {
      box.innerHTML = `<span style="font-family:var(--font-mono);font-size:10.5px;color:var(--accent);">WORKSPACE // ${state.domain.toUpperCase()}</span>`;
      return;
    }
    box.innerHTML = subs.map((s) => `
      <button class="sub-btn ${state.scene === s.scene ? "active" : ""}" type="button" data-scene="${s.scene}">
        ${px(s.icon, 13)}
        <span>${s.code}</span>
        <span>${s.label}</span>
      </button>
    `).join("");
    box.querySelectorAll(".sub-btn").forEach((b) => {
      b.onclick = () => {
        state.scene = b.dataset.scene;
        renderSubNav();
        syncCreationPanels();
      };
    });
  }

  function currentCapTag() {
    const subs = SUB_SCENES[state.domain] || [];
    const found = subs.find((s) => s.scene === state.scene);
    return found ? found.cap : "tela_h3_video";
  }

  function syncCreationPanels() {
    $("activeSceneTag").textContent = `SCENE: ${state.scene.toUpperCase()}`;
    $("composerCapBadge").textContent = `CAP: ${currentCapTag().toUpperCase()}`;
    $("boxMeshPresets").style.display = state.domain === "mesh3d" ? "flex" : "none";
    $("boxPoseControls").style.display = state.domain === "pose3d" ? "flex" : "none";

    const show3D = state.domain === "pose3d" || state.domain === "mesh3d";
    $("stage3dCanvas").style.display = show3D ? "block" : "none";
    $("stageMediaBox").style.display = show3D ? "none" : "grid";
    $("btnToggle3DWire").style.display = state.domain === "mesh3d" ? "inline-flex" : "none";
    if (show3D && state.viewport3d) {
      requestAnimationFrame(() => state.viewport3d.draw());
    } else {
      renderStageMedia();
    }
    updateCompiledCli();
  }

  function updateCompiledCli() {
    const ratio = $("ratioSelect").value;
    const res = $("resSelect").value;
    const quant = $("quantSelect").value;
    const prompt = ($("promptInput").value || "").trim().slice(0, 58);
    const target = $("targetNodeSelect").value || "auto-fleet";
    let cmd = "";
    if (state.scene === "mesh_3d") {
      cmd = `$ telax-cli mesh3d --node ${target} --preset ${state.meshPreset} --tex 2048:webp --birefnet`;
    } else if (state.scene === "video_merge") {
      cmd = `$ telax-cli merge --node ${target} --codec copy --faststart`;
    } else if (state.scene === "audio_tts") {
      cmd = `$ telax-cli tts --node ${target} --nvq 24 --text "${prompt}"`;
    } else {
      cmd = `$ telax-cli render --node ${target} --scene ${state.scene} --ratio ${ratio} --res ${res} --quant ${quant} --prompt "${prompt}"`;
    }
    $("liveCliPre").textContent = cmd;
  }

  function renderStageMedia() {
    const box = $("stageMediaBox");
    const sel = state.assets.find((a) => a.id === state.selectedAssetId);
    if (!sel) {
      box.innerHTML = `
        <div style="text-align:center;max-width:380px;">
          <div style="color:var(--accent);margin-bottom:8px;">${px("target", 32)}</div>
          <div style="font-family:var(--font-mono);font-weight:800;color:var(--accent);margin-bottom:6px;">[VIEWPORT.READY]</div>
          <div style="color:var(--text-dim);font-size:12px;line-height:1.5;">
            右侧资产支持 16 帧零解码悬停刮擦预览，点击任意作品通过 HTTP 206 Range 秒播，或在左侧派发多机渲染任务。
          </div>
        </div>
      `;
      return;
    }
    const streamUrl = `${state.hubBase}${sel.stream_url}`;
    if (sel.meta && sel.meta.kind === "video") {
      box.innerHTML = `<video src="${streamUrl}" controls autoplay loop style="max-width:100%;max-height:100%;border:1px solid var(--border);background:#000;"></video>`;
    } else if (sel.meta && sel.meta.kind === "audio") {
      box.innerHTML = `<div style="text-align:center;"><div style="color:var(--accent);margin-bottom:10px;">${px("audio", 32)}</div><audio src="${streamUrl}" controls autoplay></audio></div>`;
    } else if (sel.meta && sel.meta.kind === "mesh") {
      $("stage3dCanvas").style.display = "block";
      box.style.display = "none";
      if (state.viewport3d) state.viewport3d.draw();
    } else {
      box.innerHTML = `<img src="${streamUrl}" alt="${sel.name}" style="max-width:100%;max-height:100%;object-fit:contain;border:1px solid var(--border);" />`;
    }
  }

  // Constant-DOM Virtualized List with 16-Frame Sprite Hover Scrubbing
  function activeAssetSource() {
    const q = (($("railSearchInput") && $("railSearchInput").value) || "").trim().toLowerCase();
    let base = state.assets;
    if (q) {
      base = base.filter((a) => (a.name || "").toLowerCase().includes(q) || (a.scene || "").toLowerCase().includes(q));
    }
    if (!state.bench10k) return base;
    const synth = base.slice();
    for (let i = synth.length; i < 10000; i++) {
      synth.push({
        id: `virt_${i}`,
        name: `shot_${String(i + 1).padStart(5, "0")}_faststart.mp4`,
        scene: "video_swap",
        executed_node_id: "fleet_virtual",
        meta: { kind: "video", width: 1280, height: 720, duration_s: 5.0, scrub_frames: 16 }
      });
    }
    return synth;
  }

  function renderVirtualizedList(viewport, spacer, layer) {
    if (!viewport || !spacer || !layer) return;
    const items = activeAssetSource();
    const ROW_H = 66;
    spacer.style.height = `${items.length * ROW_H}px`;
    $("railAssetCount").textContent = `${items.length} ITEMS`;

    const scrollTop = viewport.scrollTop;
    const viewH = viewport.clientHeight || 680;
    const first = Math.max(0, Math.floor(scrollTop / ROW_H) - 2);
    const last = Math.min(items.length - 1, Math.ceil((scrollTop + viewH) / ROW_H) + 2);

    const html = [];
    for (let i = first; i <= last; i++) {
      const a = items[i];
      if (!a) continue;
      const thumbStyle = a.thumb_url
        ? `background-image:url('${state.hubBase}${a.thumb_url}');`
        : "";
      const scrubUrl = a.scrub_url ? `${state.hubBase}${a.scrub_url}` : "";
      const frames = (a.meta && a.meta.scrub_frames) || 0;
      const metaLine = a.meta && a.meta.kind === "mesh"
        ? `${a.meta.vertex_count || 8}v · ${a.meta.face_count || 12}f`
        : `${(a.meta && a.meta.kind || "media").toUpperCase()} · ${a.executed_node_id || "node"}`;

      html.push(`
        <div class="asset-row ${state.selectedAssetId === a.id ? "active" : ""}" style="top:${i * ROW_H + 4}px;" data-aid="${a.id}" data-scrub="${scrubUrl}" data-frames="${frames}" data-thumb="${a.thumb_url ? state.hubBase + a.thumb_url : ""}">
          <div class="scrub-thumb" style="${thumbStyle}">
            ${!a.thumb_url ? `<div style="display:grid;place-items:center;height:100%;color:var(--accent);">${px(a.meta && a.meta.kind === "mesh" ? "mesh3d" : "video", 16)}</div>` : ""}
            <div class="scrub-bar"></div>
          </div>
          <div style="flex:1;min-width:0;font-family:var(--font-mono);">
            <div style="font-size:11px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${a.name}</div>
            <div style="font-size:9.5px;color:var(--text-muted);margin-top:2px;">${metaLine}</div>
          </div>
        </div>
      `);
    }
    layer.innerHTML = html.join("");

    layer.querySelectorAll(".asset-row").forEach((row) => {
      const thumb = row.querySelector(".scrub-thumb");
      const bar = row.querySelector(".scrub-bar");
      const scrub = row.dataset.scrub;
      const frames = parseInt(row.dataset.frames || "0", 10);
      const origThumb = row.dataset.thumb;

      if (scrub && frames > 1) {
        thumb.addEventListener("mousemove", (e) => {
          const r = thumb.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(0.999, (e.clientX - r.left) / Math.max(1, r.width)));
          const fIdx = Math.floor(ratio * frames);
          const pct = (fIdx / (frames - 1)) * 100;
          thumb.style.backgroundImage = `url('${scrub}')`;
          thumb.style.backgroundSize = `${frames * 100}% 100%`;
          thumb.style.backgroundPosition = `${pct}% 0`;
          bar.style.width = `${Math.round(ratio * 100)}%`;
        });
        thumb.addEventListener("mouseleave", () => {
          bar.style.width = "0%";
          thumb.style.backgroundSize = "cover";
          thumb.style.backgroundPosition = "center";
          thumb.style.backgroundImage = origThumb ? `url('${origThumb}')` : "";
        });
      }

      row.onclick = () => {
        if (String(row.dataset.aid).startsWith("virt_")) return;
        state.selectedAssetId = row.dataset.aid;
        if (state.domain === "assets") {
          switchDomain("video");
        } else {
          renderStageMedia();
          renderVirtualizedList(viewport, spacer, layer);
        }
      };
    });
  }

  function renderTelemetryAndNodes() {
    const onlineNodes = state.nodes.filter((n) => n.online);
    let totalFree = 0, totalCap = 0;
    onlineNodes.forEach((n) => {
      (n.gpus || []).forEach((g) => {
        totalFree += Number(g.vram_free_mb || 0);
        totalCap += Number(g.vram_total_mb || 0);
      });
    });
    const seeders = onlineNodes.filter((n) => n.seeding_enabled).length;
    const runningJobs = state.jobs.filter((j) => j.status === "running" || j.status === "queued").length;

    $("txtFleet").textContent = `FLEET: ${onlineNodes.length} NODE`;
    $("txtP2P").textContent = `P2P: ${seeders} SEED`;
    $("txtQueue").textContent = runningJobs > 0 ? `JOBS: ${runningJobs} RUN` : "JOBS: IDLE";
    $("ledFleet").className = onlineNodes.length > 0 ? "led" : "led warn";

    const usedGB = ((totalCap - totalFree) / 1024).toFixed(1);
    const capGB = (totalCap / 1024).toFixed(1);
    $("sparkVramLabel").textContent = `VRAM ${usedGB} / ${capGB} GB`;

    const usedPct = totalCap > 0 ? Math.round(((totalCap - totalFree) / totalCap) * 100) : 15;
    state.vramHistory.push(Math.max(6, Math.min(95, usedPct)));
    if (state.vramHistory.length > 16) state.vramHistory.shift();
    state.progHistory.push(runningJobs > 0 ? 68 : 4);
    if (state.progHistory.length > 16) state.progHistory.shift();

    const toPoints = (arr) => arr.map((v, idx) => {
      const x = Math.round((idx / Math.max(1, arr.length - 1)) * 240);
      const y = Math.round(46 - (v / 100) * 40);
      return `${x},${y}`;
    }).join(" ");
    $("sparkVramPoly").setAttribute("points", toPoints(state.vramHistory));
    $("sparkJobPoly").setAttribute("points", toPoints(state.progHistory));

    const sel = $("targetNodeSelect");
    const prev = sel.value;
    sel.innerHTML = `<option value="">AUTO FLEET (按能力标签 + 空闲显存自动调度)</option>` +
      onlineNodes.map((n) => `<option value="${n.id}">PIN: ${n.name} (${n.os}-${n.arch})</option>`).join("");
    sel.value = prev;
  }

  function renderFleetAdmin() {
    const box = $("fleetAdminList");
    if (!state.nodes.length) {
      box.innerHTML = `<div class="field-box">当前暂无已接入算力设备，点击顶栏「配对」生成二维码与 6 位口令。</div>`;
      return;
    }
    box.innerHTML = state.nodes.map((n) => `
      <div class="field-box" style="margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-weight:800;color:var(--accent);">
          <span>${n.name}</span>
          <span>${n.online ? "ONLINE" : "OFFLINE"} · ${n.os}/${n.arch}</span>
        </div>
        <div style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-dim);">
          P2P 共享做种: ${n.seeding_enabled ? "已开启 (" + n.seeding_quota_gb + " GB)" : "已关闭"} · ENDPOINT: ${n.p2p_endpoint || "WS-RELAY"}
        </div>
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--text-muted);">
          PACKS: ${(n.installed_packs || []).join(", ") || "base"}
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px;">
          <button class="btn" type="button" data-ctrl="toggle_seeding" data-nid="${n.id}" data-seed="${!n.seeding_enabled}" style="height:22px;">
            ${n.seeding_enabled ? "关闭 P2P 做种" : "开启 P2P 做种"}
          </button>
          <button class="btn" type="button" data-ctrl="install_pack" data-nid="${n.id}" data-pack="moss-tts-vsr" style="height:22px;">
            下发语音/超分能力包
          </button>
        </div>
      </div>
    `).join("");

    box.querySelectorAll("button[data-ctrl]").forEach((btn) => {
      btn.onclick = async () => {
        try {
          const payload = { node_id: btn.dataset.nid, action: btn.dataset.ctrl };
          if (btn.dataset.ctrl === "toggle_seeding") {
            payload.seeding_enabled = btn.dataset.seed === "true";
          } else if (btn.dataset.ctrl === "install_pack") {
            payload.pack_id = btn.dataset.pack;
          }
          await api("/api/v1/nodes/control", { method: "POST", body: JSON.stringify(payload) });
          toast("节点指令已下发");
          await refreshAll();
          renderFleetAdmin();
        } catch (err) {
          toast(err.message);
        }
      };
    });
  }

  function renderBatchRuns() {
    $("batchCountBadge").textContent = `${state.batches.length} RUNS`;
    const box = $("batchRunsList");
    if (!state.batches.length) {
      box.innerHTML = `<div class="field-box">在左侧填写 ${"${a}"} 模板与输入文件列表，即可将任务切片并行分发到多台算力节点。</div>`;
      return;
    }
    box.innerHTML = state.batches.map((b) => `
      <div class="field-box" style="margin-bottom:8px;font-family:var(--font-mono);">
        <div style="display:flex;justify-content:space-between;color:var(--accent);font-weight:700;">
          <span>${b.name} (${b.scene})</span>
          <span>DONE ${b.completed_items} / ${b.total_items}</span>
        </div>
        <div style="font-size:10.5px;color:var(--text-dim);">TEMPLATE: ${b.prompt_template}</div>
      </div>
    `).join("");
  }

  async function renderReviewWorkspace() {
    const sel = $("reviewPipelineSelect");
    if (!state.pipelines.length) {
      sel.innerHTML = `<option value="">[QA] 暂无审查批次</option>`;
      $("reviewShotsList").innerHTML = `<div class="field-box">点击上方「从当前资产新建审查批次」进入 ABCD 多人协同审片。</div>`;
      return;
    }
    if (!state.selectedPipelineId || !state.pipelines.some((p) => p.id === state.selectedPipelineId)) {
      state.selectedPipelineId = state.pipelines[0].id;
    }
    sel.innerHTML = state.pipelines.map((p) =>
      `<option value="${p.id}" ${p.id === state.selectedPipelineId ? "selected" : ""}>[QA] ${p.name} (Round ${p.round_num})</option>`
    ).join("");

    state.reviewItems = await api(`/api/v1/pipelines/items?pipeline_id=${encodeURIComponent(state.selectedPipelineId)}`);
    renderTopDomains();
    if (!state.selectedReviewItemId && state.reviewItems.length) {
      state.selectedReviewItemId = state.reviewItems[0].id;
    }

    $("reviewShotsList").innerHTML = state.reviewItems.map((it) => `
      <div class="field-box" data-rit="${it.id}" style="margin-bottom:6px;cursor:pointer;border-color:${it.id === state.selectedReviewItemId ? "var(--accent)" : "var(--border)"};">
        <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-weight:700;">
          <span style="color:var(--accent);">${it.shot_id} · v${it.version}</span>
          <span>[${it.grade}] ${it.locked_by_director ? "LOCKED" : ""}</span>
        </div>
        <div style="font-size:10.5px;color:var(--text-dim);">${it.note || "待填写审查意见"}</div>
      </div>
    `).join("");

    $("reviewShotsList").querySelectorAll("[data-rit]").forEach((el) => {
      el.onclick = () => {
        state.selectedReviewItemId = el.dataset.rit;
        syncSelectedReviewShot();
        renderReviewWorkspace();
      };
    });
    syncSelectedReviewShot();
  }

  function syncSelectedReviewShot() {
    const it = state.reviewItems.find((x) => x.id === state.selectedReviewItemId);
    if (!it) return;
    $("reviewShotHeader").textContent = `${it.shot_id} // GRADE: ${it.grade} · v${it.version} ${it.locked_by_director ? "[A_LOCKED]" : ""}`;
    $("reviewNoteInput").value = it.note || "";
    $("chkDirectorLock").checked = !!it.locked_by_director;

    const asset = state.assets.find((a) => a.id === it.asset_id);
    const pbox = $("reviewPlayerBox");
    if (asset && asset.meta && asset.meta.kind === "video") {
      pbox.innerHTML = `<video id="reviewVideoEl" src="${state.hubBase}${asset.stream_url}" controls loop style="max-width:100%;max-height:420px;border:1px solid var(--border);"></video>`;
    } else if (asset) {
      pbox.innerHTML = `<img src="${state.hubBase}${asset.stream_url}" alt="${asset.name}" style="max-width:100%;max-height:420px;object-fit:contain;" />`;
    } else {
      pbox.innerHTML = `<div style="color:var(--text-muted);font-family:var(--font-mono);">SHOT ASSET: ${it.asset_id}</div>`;
    }
  }

  async function submitReviewGrade(explicitGrade) {
    const it = state.reviewItems.find((x) => x.id === state.selectedReviewItemId);
    if (!it) return;
    try {
      const updated = await api(`/api/v1/pipelines/grade?item_id=${encodeURIComponent(it.id)}`, {
        method: "POST",
        body: JSON.stringify({
          grade: explicitGrade || it.grade,
          note: $("reviewNoteInput").value,
          lock_by_director: $("chkDirectorLock").checked,
          expected_version: it.version
        })
      });
      toast(`已保存 ${updated.shot_id} -> ${updated.grade} (v${updated.version})`);
      await renderReviewWorkspace();
    } catch (err) {
      toast(err.message);
    }
  }

  async function submitSingleJob() {
    try {
      const job = await api("/api/v1/jobs", {
        method: "POST",
        body: JSON.stringify({
          project_id: state.projectId,
          scene: state.scene,
          required_caps: [currentCapTag()],
          min_vram_mb: parseInt($("vramGateSelect").value, 10) || 8000,
          pinned_node_id: $("targetNodeSelect").value,
          parameters: {
            prompt: $("promptInput").value,
            aspect_ratio: $("ratioSelect").value,
            resolution_tier: $("resSelect").value,
            dit_quant: $("quantSelect").value,
            mesh_preset: state.meshPreset
          }
        })
      });
      $("cliJobStatus").textContent = `DISPATCHED: ${job.job_id} -> ${job.assigned_node_id}`;
      toast(`已派发至节点 ${job.assigned_node_id}`);
      await refreshAll();
    } catch (err) {
      toast(err.message);
    }
  }

  async function openPairingModal(role) {
    state.inviteRole = role || state.inviteRole || "node";
    $("pairModal").classList.add("open");
    document.querySelectorAll("[data-inv-role]").forEach((b) => {
      b.classList.toggle("active", b.dataset.invRole === state.inviteRole);
    });
    try {
      const inv = await api("/api/v1/invites", {
        method: "POST",
        body: JSON.stringify({ role: state.inviteRole, max_uses: 5 })
      });
      $("pairPinValue").textContent = inv.pin_display;
      $("pairPagesUrl").value = inv.pages_url;
      $("pairQrContainer").innerHTML = inv.pixel_svg_qr;
    } catch (err) {
      $("pairPinValue").textContent = "OFFLINE";
      toast(err.message);
    }
  }

  function openCmdPalette() {
    $("cmdModal").classList.add("open");
    const inp = $("cmdSearchInput");
    inp.value = "";
    const renderCmdList = () => {
      const q = inp.value.trim().toLowerCase();
      const hits = DOMAINS.filter((d) => !q || d.label.includes(q) || d.key.includes(q) || d.idx.includes(q));
      $("cmdResultsList").innerHTML = hits.map((d) => `
        <button class="btn" type="button" data-cmd-dom="${d.key}" style="justify-content:space-between;width:100%;">
          <span>${d.idx} // ${d.label}</span>
          <span style="color:var(--accent);">${d.key.toUpperCase()}</span>
        </button>
      `).join("");
      $("cmdResultsList").querySelectorAll("[data-cmd-dom]").forEach((b) => {
        b.onclick = () => {
          $("cmdModal").classList.remove("open");
          switchDomain(b.dataset.cmdDom);
        };
      });
    };
    inp.oninput = renderCmdList;
    renderCmdList();
    inp.focus();
  }

  function connectClientWebSocket() {
    try {
      const wsBase = state.hubBase.replace(/^http/, "ws");
      const sock = new WebSocket(`${wsBase}/api/v1/ws/client`);
      sock.onmessage = () => { refreshAll(); };
      sock.onclose = () => { setTimeout(connectClientWebSocket, 3000); };
    } catch (_) {}
  }

  async function refreshAll() {
    try {
      const [projs, nodes, assets, jobs, batches, pipes] = await Promise.all([
        api("/api/v1/projects"),
        api("/api/v1/nodes"),
        api(`/api/v1/assets?project_id=${encodeURIComponent(state.projectId)}`),
        api("/api/v1/jobs"),
        api(`/api/v1/batches?project_id=${encodeURIComponent(state.projectId)}`),
        api(`/api/v1/pipelines?project_id=${encodeURIComponent(state.projectId)}`)
      ]);
      state.nodes = nodes || [];
      state.assets = assets || [];
      state.jobs = jobs || [];
      state.batches = batches || [];
      state.pipelines = pipes || [];

      if (Array.isArray(projs) && projs.length) {
        $("projectSelect").innerHTML = projs.map((p) => `<option value="${p.id}">PROJ: ${p.name}</option>`).join("");
      }
      renderTelemetryAndNodes();
      renderTopDomains();
      renderVirtualizedList($("railVirtualViewport"), $("railVirtualSpacer"), $("railVirtualLayer"));
      if (state.domain === "assets") {
        renderFleetAdmin();
        renderVirtualizedList($("catVirtualViewport"), $("catVirtualSpacer"), $("catVirtualLayer"));
      } else if (state.domain === "batch") {
        renderBatchRuns();
      }
    } catch (_) {}
  }

  document.addEventListener("DOMContentLoaded", async () => {
    mountStaticIcons();
    state.viewport3d = window.TelaStage3D.createInteractiveViewport($("stage3dCanvas"), () => state.domain);
    renderTopDomains();
    renderSubNav();
    syncCreationPanels();

    // Wire events
    $("roleSelect").onchange = () => {
      state.role = $("roleSelect").value;
      toast(`已切换身份为 ${state.role.toUpperCase()}`);
      refreshAll();
    };
    ["promptInput", "ratioSelect", "resSelect", "quantSelect", "targetNodeSelect"].forEach((id) => {
      $(id).addEventListener("input", updateCompiledCli);
      $(id).addEventListener("change", updateCompiledCli);
    });
    $("meshPresetChips").querySelectorAll(".chip").forEach((c) => {
      c.onclick = () => {
        state.meshPreset = c.dataset.preset;
        $("meshPresetChips").querySelectorAll(".chip").forEach((x) => x.classList.toggle("active", x === c));
        updateCompiledCli();
      };
    });
    $("poseCamChips").querySelectorAll("[data-cam]").forEach((c) => {
      c.onclick = () => {
        $("poseCamChips").querySelectorAll("[data-cam]").forEach((x) => x.classList.toggle("active", x === c));
        state.viewport3d.setCameraPreset(c.dataset.cam);
      };
    });
    $("btnTogglePoseArm").onclick = () => state.viewport3d.togglePoseAction();
    $("btnToggle3DWire").onclick = () => state.viewport3d.toggleWireMode();
    $("btnClearStage").onclick = () => { state.selectedAssetId = ""; renderStageMedia(); };

    $("btnSubmitJob").onclick = submitSingleJob;
    $("btnCopyCli").onclick = () => {
      navigator.clipboard && navigator.clipboard.writeText($("liveCliPre").textContent);
      toast("已复制编译 CLI");
    };
    $("btnDryRunCopy").onclick = $("btnCopyCli").onclick;

    $("btnOpenPairModal").onclick = () => openPairingModal("node");
    $("btnClosePairModal").onclick = () => $("pairModal").classList.remove("open");
    document.querySelectorAll("[data-inv-role]").forEach((b) => {
      b.onclick = () => openPairingModal(b.dataset.invRole);
    });
    $("btnCopyPairLink").onclick = () => {
      navigator.clipboard && navigator.clipboard.writeText($("pairPagesUrl").value);
      toast("已复制 GitHub Pages 个性化安装链接");
    };

    $("btnCmdPalette").onclick = openCmdPalette;
    $("btnCloseCmdModal").onclick = () => $("cmdModal").classList.remove("open");
    $("btnSyncAll").onclick = () => { refreshAll(); toast("集群状态已同步"); };
    $("btnFreeFleetVram").onclick = async () => {
      const nid = $("targetNodeSelect").value || (state.nodes[0] && state.nodes[0].id);
      if (!nid) { toast("暂无在线节点"); return; }
      try {
        await api("/api/v1/nodes/control", { method: "POST", body: JSON.stringify({ node_id: nid, action: "free_vram" }) });
        toast(`已向节点 ${nid} 下发清显存指令`);
      } catch (err) { toast(err.message); }
    };

    $("railVirtualViewport").addEventListener("scroll", () => {
      renderVirtualizedList($("railVirtualViewport"), $("railVirtualSpacer"), $("railVirtualLayer"));
    }, { passive: true });
    $("catVirtualViewport").addEventListener("scroll", () => {
      renderVirtualizedList($("catVirtualViewport"), $("catVirtualSpacer"), $("catVirtualLayer"));
    }, { passive: true });
    $("railSearchInput").oninput = () => {
      renderVirtualizedList($("railVirtualViewport"), $("railVirtualSpacer"), $("railVirtualLayer"));
    };
    $("btnToggle10kBench").onclick = () => {
      state.bench10k = !state.bench10k;
      renderVirtualizedList($("catVirtualViewport"), $("catVirtualSpacer"), $("catVirtualLayer"));
      toast(state.bench10k ? "已开启 10,000 资产定高虚拟滚动压测" : "已切回真实数据库资产列表");
    };

    // LLM
    $("btnSendLlm").onclick = async () => {
      const txt = ($("llmPromptInput").value || "").trim();
      if (!txt) return;
      $("llmPromptInput").value = "";
      try {
        const res = await api("/api/v1/chats/messages", {
          method: "POST",
          body: JSON.stringify({ project_id: state.projectId, content: txt })
        });
        $("llmNodeBadge").textContent = `ROUTED NODE: ${res.conversation.target_node_id}`;
        $("llmMessagesBox").innerHTML = (res.messages || []).map((m) => `
          <div class="field-box" style="border-color:${m.role === "assistant" ? "var(--accent-border)" : "var(--border)"};">
            <div style="font-family:var(--font-mono);font-size:10px;color:var(--accent);">${m.role.toUpperCase()} ${m.executed_node_id ? "· " + m.executed_node_id : ""}</div>
            <div>${m.content}</div>
          </div>
        `).join("");
      } catch (err) { toast(err.message); }
    };

    // Batch
    $("btnLaunchBatch").onclick = async () => {
      const files = ($("batchFilesInput").value || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      try {
        const b = await api("/api/v1/batches", {
          method: "POST",
          body: JSON.stringify({
            project_id: state.projectId,
            name: $("batchNameInput").value,
            scene: "video_swap",
            required_caps: ["tela_h3_video"],
            min_vram_mb: 8000,
            prompt_template: $("batchTemplateInput").value,
            input_files: files
          })
        });
        toast(`已分片派发 ${b.total_items} 个并行任务`);
        await refreshAll();
        renderBatchRuns();
      } catch (err) { toast(err.message); }
    };

    // ABCD Review
    $("btnCreatePipeline").onclick = async () => {
      const ids = state.assets.slice(0, 12).map((a) => a.id);
      if (!ids.length) { toast("请先生成至少 1 条资产"); return; }
      try {
        const res = await api("/api/v1/pipelines", {
          method: "POST",
          body: JSON.stringify({ project_id: state.projectId, name: `批次验收-${state.pipelines.length + 1}`, asset_ids: ids })
        });
        state.selectedPipelineId = res.pipeline.id;
        await refreshAll();
        await renderReviewWorkspace();
      } catch (err) { toast(err.message); }
    };
    $("reviewPipelineSelect").onchange = () => {
      state.selectedPipelineId = $("reviewPipelineSelect").value;
      state.selectedReviewItemId = "";
      renderReviewWorkspace();
    };
    document.querySelectorAll("[data-grade]").forEach((b) => {
      b.onclick = () => submitReviewGrade(b.dataset.grade);
    });
    $("btnSaveGrade").onclick = () => submitReviewGrade("");
    $("btnStepPrevFrame").onclick = () => {
      const v = $("reviewVideoEl");
      if (v) { v.pause(); v.currentTime = Math.max(0, v.currentTime - 1 / 24); }
    };
    $("btnStepNextFrame").onclick = () => {
      const v = $("reviewVideoEl");
      if (v) { v.pause(); v.currentTime = v.currentTime + 1 / 24; }
    };
    $("btnExportAgentReport").onclick = async () => {
      if (!state.selectedPipelineId) return;
      try {
        const res = await api(`/api/v1/pipelines/export?pipeline_id=${encodeURIComponent(state.selectedPipelineId)}`);
        $("reviewAgentPreview").textContent = res.markdown;
        navigator.clipboard && navigator.clipboard.writeText(res.markdown);
        toast("已复制结构化审查报告给 Agent");
      } catch (err) { toast(err.message); }
    };

    window.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openCmdPalette();
      } else if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        submitSingleJob();
      } else if (e.key === "Escape") {
        $("pairModal").classList.remove("open");
        $("cmdModal").classList.remove("open");
      }
    });

    await refreshAll();
    connectClientWebSocket();
  });
})();
