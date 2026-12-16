// 手动转换工具卡片新增功能：CSV 批量提取 IP/端口、IP 端口转 CSV
// 独立 IIFE，避免与项目现有函数、元素 ID 冲突；不修改原有三个标签页逻辑。
(function () {
  "use strict";

  const NT_MAX_FILES = 100;
  const NT_COLUMN_LABELS = {
    ip: "IP地址",
    port: "端口",
    protocol: "协议",
    url: "URL",
    original: "原始输入",
    source: "来源文件",
    country: "国家",
    region: "地区",
    city: "城市",
  };

  const ntState = {
    files: [],
    batchText: "",
    manualCsv: "",
  };
  const ntEls = {};

  // ==================== 初始化 ====================

  function initNodeTools() {
    ntEls.dropArea = document.getElementById("ntDropArea");
    if (!ntEls.dropArea) return;

    ntEls.fileInput = document.getElementById("ntFileInput");
    ntEls.selectFileBtn = document.getElementById("ntSelectFileBtn");
    ntEls.fileInfo = document.getElementById("ntFileInfo");
    ntEls.fileListPanel = document.getElementById("ntFileListPanel");
    ntEls.fileList = document.getElementById("ntFileList");
    ntEls.addMoreFilesBtn = document.getElementById("ntAddMoreFilesBtn");
    ntEls.clearFilesBtn = document.getElementById("ntClearFilesBtn");
    ntEls.batchProcessing = document.getElementById("ntBatchProcessing");
    ntEls.batchStatus = document.getElementById("ntBatchStatus");
    ntEls.progressFill = document.getElementById("ntProgressFill");
    ntEls.connector = document.getElementById("ntConnector");
    ntEls.separator = document.getElementById("ntSeparator");
    ntEls.batchOptions = document.getElementById("ntBatchOptions");
    ntEls.extractBtn = document.getElementById("ntExtractBtn");
    ntEls.batchResultSection = document.getElementById("ntBatchResultSection");
    ntEls.batchResultStats = document.getElementById("ntBatchResultStats");
    ntEls.batchPreview = document.getElementById("ntBatchPreview");
    ntEls.batchCopyBtn = document.getElementById("ntBatchCopyBtn");
    ntEls.batchDownloadBtn = document.getElementById("ntBatchDownloadBtn");
    ntEls.batchClearBtn = document.getElementById("ntBatchClearBtn");

    ntEls.manualInput = document.getElementById("ntManualInput");
    ntEls.outputColumns = document.getElementById("ntOutputColumns");
    ntEls.convertBtn = document.getElementById("ntConvertBtn");
    ntEls.manualResultSection = document.getElementById(
      "ntManualResultSection",
    );
    ntEls.manualResultStats = document.getElementById("ntManualResultStats");
    ntEls.manualCsvPreview = document.getElementById("ntManualCsvPreview");
    ntEls.manualCopyBtn = document.getElementById("ntManualCopyBtn");
    ntEls.manualDownloadBtn = document.getElementById("ntManualDownloadBtn");
    ntEls.manualClearBtn = document.getElementById("ntManualClearBtn");

    ntBindEvents();
  }

  function ntBindEvents() {
    ntEls.selectFileBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      ntEls.fileInput.click();
    });
    ntEls.addMoreFilesBtn.addEventListener("click", () => {
      ntEls.fileInput.click();
    });
    ntEls.fileInput.addEventListener("change", () => {
      const files = Array.from(ntEls.fileInput.files || []);
      // 重置 value，允许再次选择同一文件
      ntEls.fileInput.value = "";
      ntAddFiles(files);
    });

    ntEls.dropArea.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      ntEls.fileInput.click();
    });
    ["dragenter", "dragover"].forEach((eventName) => {
      ntEls.dropArea.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        ntEls.dropArea.classList.add("nt-dragover");
      });
    });
    ["dragleave", "drop"].forEach((eventName) => {
      ntEls.dropArea.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        ntEls.dropArea.classList.remove("nt-dragover");
      });
    });
    ntEls.dropArea.addEventListener("drop", (e) => {
      const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
      ntAddFiles(files);
    });

    ntEls.clearFilesBtn.addEventListener("click", ntHandleClearFiles);
    ntEls.extractBtn.addEventListener("click", ntHandleExtract);
    ntEls.batchCopyBtn.addEventListener("click", () => {
      if (!ntState.batchText) {
        showNotification("复制失败", "暂无可复制的提取结果", "warning");
        return;
      }
      copyText(ntState.batchText);
    });
    ntEls.batchDownloadBtn.addEventListener("click", ntDownloadBatchResult);
    ntEls.batchClearBtn.addEventListener("click", ntClearBatchResult);

    ntEls.convertBtn.addEventListener("click", ntHandleConvert);
    ntEls.manualCopyBtn.addEventListener("click", () => {
      if (!ntState.manualCsv) {
        showNotification("复制失败", "暂无可复制的CSV内容", "warning");
        return;
      }
      copyText(ntState.manualCsv);
    });
    ntEls.manualDownloadBtn.addEventListener("click", ntDownloadManualCsv);
    ntEls.manualClearBtn.addEventListener("click", ntClearManualResult);
  }

  // ==================== 通用小工具 ====================

  function ntEscapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function ntTimestamp() {
    return new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  }

  function ntFormatFileSize(bytes) {
    if (!bytes) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return (
      parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
    );
  }

  function ntNotify(title, message, type) {
    if (typeof showNotification === "function") {
      showNotification(title, message, type || "info");
    }
  }

  function ntLog(action, message, level) {
    if (typeof addLog === "function") {
      addLog(action, message, level || "info");
    }
  }

  function ntDownloadFile(content, fileName, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function ntIsIpAddress(str) {
    if (!str) return false;
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
    if (!ipRegex.test(str)) return false;
    const parts = str.split(".");
    for (const part of parts) {
      const num = parseInt(part, 10);
      if (num < 0 || num > 255) return false;
    }
    return true;
  }

  function ntIsPortNumber(str) {
    if (str === "" || str == null) return false;
    if (!/^\d{1,5}$/.test(String(str).trim())) return false;
    const port = parseInt(str, 10);
    return !isNaN(port) && port >= 1 && port <= 65535;
  }

  function ntCleanIp(ip) {
    if (!ip) return "";
    if (ip.includes("://")) ip = ip.split("://")[1];
    if (ip.includes(":")) ip = ip.split(":")[0];
    if (ip.includes("/")) ip = ip.split("/")[0];
    return ip.trim();
  }

  function ntCleanPort(port) {
    if (!port) return "";
    return String(port).replace(/\D/g, "");
  }

  // ==================== CSV 批量提取：文件管理 ====================

  function ntIsValidCsvFile(file) {
    return (
      /\.csv$/i.test(file.name) ||
      file.type === "text/csv" ||
      file.type === "application/vnd.ms-excel"
    );
  }

  function ntAddFiles(rawFiles) {
    const files = Array.from(rawFiles || []);
    if (!files.length) return;

    const valid = files.filter(ntIsValidCsvFile);
    if (!valid.length) {
      ntNotify("文件错误", "请选择CSV格式的文件", "warning");
      return;
    }
    const invalidCount = files.length - valid.length;
    if (invalidCount > 0) {
      ntNotify(
        "已忽略非CSV文件",
        `有 ${invalidCount} 个文件不是CSV格式，已自动忽略`,
        "warning",
      );
    }

    if (ntState.files.length >= NT_MAX_FILES) {
      ntNotify(
        "文件数量超限",
        `最多只能选择${NT_MAX_FILES}个文件，当前已选择${ntState.files.length}个`,
        "warning",
      );
      return;
    }

    const room = NT_MAX_FILES - ntState.files.length;
    const fitting = valid.slice(0, room);
    const deduped = fitting.filter(
      (file) =>
        !ntState.files.some(
          (existing) =>
            existing.name === file.name && existing.size === file.size,
        ),
    );

    if (!deduped.length) {
      ntNotify("提示", "没有新文件可添加（可能已存在相同的文件）", "info");
      return;
    }

    ntState.files.push(...deduped);
    if (valid.length > room) {
      ntNotify(
        "文件数量超限",
        `最多只能选择${NT_MAX_FILES}个文件，已添加前 ${room} 个`,
        "warning",
      );
    }
    ntRenderFileList();
  }

  function ntRenderFileList() {
    const count = ntState.files.length;
    if (!count) {
      ntEls.fileListPanel.hidden = true;
      ntEls.fileList.replaceChildren();
      ntEls.fileInfo.textContent = `未选择文件（最多${NT_MAX_FILES}个）`;
      return;
    }

    ntEls.fileListPanel.hidden = false;
    const totalSize = ntState.files.reduce((sum, file) => sum + file.size, 0);
    ntEls.fileInfo.textContent = `已选择 ${count} 个文件（总共 ${ntFormatFileSize(totalSize)}）`;

    ntEls.fileList.replaceChildren();
    ntState.files.forEach((file, index) => {
      const row = document.createElement("div");
      row.className = "nt-file-item";

      const name = document.createElement("span");
      name.className = "nt-file-name";
      name.textContent = file.name;
      name.title = file.name;

      const size = document.createElement("span");
      size.className = "nt-file-size";
      size.textContent = ntFormatFileSize(file.size);

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "nt-file-remove";
      removeBtn.title = "移除该文件";
      removeBtn.setAttribute("aria-label", `移除 ${file.name}`);
      removeBtn.textContent = "×";
      removeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        ntState.files.splice(index, 1);
        ntRenderFileList();
      });

      row.append(name, size, removeBtn);
      ntEls.fileList.appendChild(row);
    });
  }

  function ntHandleClearFiles() {
    if (!ntState.files.length) return;
    const count = ntState.files.length;
    const doClear = () => {
      ntState.files = [];
      ntEls.fileInput.value = "";
      ntRenderFileList();
      ntClearBatchResult();
    };
    if (typeof showConfirmDialog === "function") {
      showConfirmDialog(
        "清空文件",
        `确定要清空 ${count} 个文件吗？`,
        doClear,
        null,
        "warning",
      );
    } else {
      doClear();
    }
  }

  // ==================== CSV 批量提取：解析 ====================

  function ntReadFileText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = () =>
        reject(new Error(`读取文件失败: ${file.name}`));
      reader.readAsText(file);
    });
  }

  function ntFindHeaderIndex(headers, keywords) {
    for (let i = 0; i < headers.length; i++) {
      const header = headers[i].toLowerCase().replace(/\s+/g, "");
      if (!header) continue;
      for (const keyword of keywords) {
        if (header.includes(keyword.toLowerCase())) return i;
      }
    }
    return -1;
  }

  function ntExtractIpPortFromCell(cell) {
    let ip = "";
    let port = "";
    if (!cell) return { ip, port };
    cell = String(cell).trim();

    // 格式1: http://1.1.1.1:449、https://1.1.1.1:449、1.1.1.1:449
    const ipPortMatch = cell.match(
      /(?:https?:\/\/)?(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}):(\d{1,5})/i,
    );
    if (ipPortMatch) {
      return { ip: ipPortMatch[1], port: ipPortMatch[2] };
    }

    // 格式2: 单独的IP地址
    const ipMatch = cell.match(/(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})/);
    if (ipMatch) return { ip: ipMatch[1], port: "" };

    return { ip, port };
  }

  function ntParseCsvData(csvText, fileName) {
    const results = [];
    const lines = String(csvText)
      .split(/\r?\n/)
      .filter((line) => line.trim() !== "");
    if (!lines.length) return results;

    const firstCells = parseCSVLine(lines[0]).map((cell) =>
      String(cell).replace(/^\uFEFF/, "").trim(),
    );

    // 判断首行是否为标题行：若首行出现 IP/端口或 ip:port 组合，则视为数据行
    const firstRowLooksLikeData = firstCells.some((cell) => {
      if (!cell) return false;
      if (ntIsIpAddress(ntCleanIp(cell))) return true;
      if (ntIsPortNumber(cell)) return true;
      const extracted = ntExtractIpPortFromCell(cell);
      return (
        !!extracted.ip &&
        ntIsIpAddress(extracted.ip) &&
        ntIsPortNumber(extracted.port)
      );
    });
    const hasHeader = !firstRowLooksLikeData;

    let ipColumn = -1;
    let portColumn = -1;
    if (hasHeader) {
      ipColumn = ntFindHeaderIndex(firstCells, ["ip地址", "ip", "地址"]);
      portColumn = ntFindHeaderIndex(firstCells, ["port", "端口", "ports"]);
    }
    const dataStart = hasHeader ? 1 : 0;

    // 表头未识别时，用前几行数据启发式探测
    if (ipColumn === -1 || portColumn === -1) {
      let foundIpCol = -1;
      let foundPortCol = -1;
      const endRow = Math.min(lines.length, dataStart + 5);
      for (
        let r = dataStart;
        r < endRow && (foundIpCol === -1 || foundPortCol === -1);
        r++
      ) {
        const cells = parseCSVLine(lines[r]);
        for (let i = 0; i < cells.length; i++) {
          const cell = String(cells[i]).trim();
          if (!cell) continue;

          if (foundIpCol === -1) {
            if (ntIsIpAddress(cell)) {
              foundIpCol = i;
            } else {
              const extracted = ntExtractIpPortFromCell(cell);
              if (extracted.ip && ntIsIpAddress(extracted.ip)) {
                foundIpCol = i;
              }
            }
          }
          if (foundPortCol === -1) {
            if (ntIsPortNumber(cell)) {
              foundPortCol = i;
            } else if (cell.includes(":") && cell.split(":").length === 2) {
              const parts = cell.split(":");
              if (ntIsIpAddress(parts[0]) && ntIsPortNumber(parts[1])) {
                foundPortCol = i;
              }
            }
          }
        }
      }
      if (foundIpCol !== -1 && ipColumn === -1) ipColumn = foundIpCol;
      if (foundPortCol !== -1 && portColumn === -1) portColumn = foundPortCol;
    }

    if (ipColumn === -1) ipColumn = 0;
    if (portColumn === -1) {
      const sample =
        lines.length > dataStart ? parseCSVLine(lines[dataStart]) : [];
      portColumn = sample.length > 1 ? sample.length - 1 : 1;
    }

    for (let r = dataStart; r < lines.length; r++) {
      const cells = parseCSVLine(lines[r]).map((cell) =>
        String(cell).trim(),
      );
      if (!cells.some(Boolean)) continue;
      if (cells.length <= Math.max(ipColumn, portColumn)) continue;

      let ip = "";
      let port = "";

      if (ipColumn === portColumn) {
        // 单列同时包含 ip:port
        const extracted = ntExtractIpPortFromCell(cells[ipColumn]);
        ip = ntCleanIp(extracted.ip);
        port = ntCleanPort(extracted.port);
      } else {
        ip = ntCleanIp(cells[ipColumn] || "");
        port = ntCleanPort(cells[portColumn] || "");
      }

      const validFromColumns = ntIsIpAddress(ip) && ntIsPortNumber(port);
      if (!validFromColumns) {
        // 从其他单元格尝试抓取 ip:port
        for (let col = 0; col < cells.length; col++) {
          const extracted = ntExtractIpPortFromCell(cells[col]);
          if (!ntIsIpAddress(ip) && ntIsIpAddress(extracted.ip)) {
            ip = ntCleanIp(extracted.ip);
          }
          if (
            !ntIsPortNumber(port) &&
            ntIsPortNumber(extracted.port) &&
            (!extracted.ip || extracted.ip === ip)
          ) {
            port = ntCleanPort(extracted.port);
          }
          if (ntIsIpAddress(ip) && ntIsPortNumber(port)) break;
        }
      }

      if (ntIsIpAddress(ip) && ntIsPortNumber(port)) {
        results.push({
          ip,
          port,
          protocol: "tcp",
          original: `${ip}:${port}`,
          fileName,
        });
      }
    }

    return results;
  }

  async function ntHandleExtract() {
    if (!ntState.files.length) {
      ntNotify("无法提取", "请先选择CSV文件", "warning");
      return;
    }

    const batchOption = ntEls.batchOptions.value;
    const keepSourceInfo = batchOption === "keep-source";
    const deduplicate = batchOption === "merge-deduplicate";

    const extractedData = [];
    const sourceCounts = {};
    const uniqueSet = new Set();

    ntEls.batchProcessing.hidden = false;
    ntEls.batchStatus.textContent = `正在处理文件: 0/${ntState.files.length}`;
    ntEls.progressFill.style.width = "0%";

    try {
      for (let i = 0; i < ntState.files.length; i++) {
        const file = ntState.files[i];
        ntEls.batchStatus.textContent = `正在处理文件: ${i + 1}/${ntState.files.length} - ${file.name}`;
        ntEls.progressFill.style.width = `${((i + 1) / ntState.files.length) * 100}%`;

        const text = await ntReadFileText(file);
        const parsed = ntParseCsvData(text, file.name);

        parsed.forEach((item) => {
          if (keepSourceInfo) item.source = file.name;
          const uniqueKey = `${item.ip}:${item.port}`;
          if (deduplicate && uniqueSet.has(uniqueKey)) return;
          uniqueSet.add(uniqueKey);
          extractedData.push(item);
          sourceCounts[file.name] = (sourceCounts[file.name] || 0) + 1;
        });
      }

      ntEls.batchProcessing.hidden = true;

      const fileCount = Object.keys(sourceCounts).length;
      const totalCount = extractedData.length;

      if (!totalCount) {
        ntClearBatchResult();
        ntNotify(
          "提取完成",
          "未从所选CSV文件中找到有效的IP和端口组合",
          "warning",
        );
        ntLog("CSV批量提取", "未找到有效的IP和端口组合", "warning");
        return;
      }

      const connector = ntEls.connector.value;
      const separator =
        ntEls.separator.value === "\\n" ? "\n" : ntEls.separator.value;
      const lines = extractedData.map((item) => {
        let line = `${item.ip}${connector}${item.port}`;
        if (keepSourceInfo && item.fileName) {
          line += ` [来自: ${item.fileName}]`;
        }
        return line;
      });
      const resultText = lines.join(separator);

      ntState.batchText = resultText;
      ntEls.batchPreview.textContent = resultText;
      ntEls.batchResultStats.textContent = `${totalCount} 个项目（来自 ${fileCount} 个文件）`;
      ntEls.batchResultSection.hidden = false;

      const message = `成功从 ${fileCount} 个文件中提取到 ${totalCount} 个有效的IP和端口组合`;
      ntNotify("提取成功", message, "success");
      ntLog("CSV批量提取", message, "success");
    } catch (error) {
      ntEls.batchProcessing.hidden = true;
      const msg = (error && error.message) || String(error);
      ntNotify(
        "处理失败",
        `处理文件时出错: ${ntEscapeHtml(msg)}`,
        "error",
      );
      ntLog("CSV批量提取", `处理失败: ${msg}`, "error");
    }
  }

  function ntDownloadBatchResult() {
    if (!ntState.batchText) {
      ntNotify("下载失败", "请先提取数据", "warning");
      return;
    }
    const fileName = `批量提取结果_${ntTimestamp()}.txt`;
    ntDownloadFile(ntState.batchText, fileName, "text/plain;charset=utf-8");
    ntNotify("下载成功", `已下载 ${fileName}`, "success");
    ntLog("下载文件", `批量提取结果 ${fileName} 已下载`, "success");
  }

  function ntClearBatchResult() {
    ntState.batchText = "";
    ntEls.batchPreview.textContent = "";
    ntEls.batchResultStats.textContent = "0 个项目（来自 0 个文件）";
    ntEls.batchResultSection.hidden = true;
  }

  // ==================== IP 端口转 CSV：解析 ====================

  function ntIsAddressToken(token) {
    return /^(?:\d{1,3}\.){3}\d{1,3}$/.test(token) ||
      /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(token);
  }

  // 将一行拆分为多个待解析条目，兼容单行逗号、分号、竖线、空格分隔
  function ntSplitLineItems(line) {
    const items = [];
    const groups = line
      .split(/[,;]+/)
      .map((part) => part.trim())
      .filter(Boolean);

    const pairRegex =
      /(?:https?:\/\/)?((?:\d{1,3}\.){3}\d{1,3}|[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})(?::|\s+|-|\|)(\d{1,5})/gi;

    groups.forEach((group) => {
      if (group.includes("|")) {
        const tokens = group
          .split("|")
          .map((token) => token.trim())
          .filter(Boolean);
        let paired = tokens.length >= 2 && tokens.length % 2 === 0;
        if (paired) {
          for (let i = 0; i < tokens.length; i += 2) {
            if (
              !ntIsAddressToken(tokens[i]) ||
              !ntIsPortNumber(tokens[i + 1])
            ) {
              paired = false;
              break;
            }
          }
        }
        if (paired) {
          for (let i = 0; i < tokens.length; i += 2) {
            items.push(`${tokens[i]}|${tokens[i + 1]}`);
          }
          return;
        }
      }

      const matches = group.match(pairRegex);
      if (matches && matches.length > 1) {
        items.push(...matches.map((m) => m.trim()));
        return;
      }
      items.push(group);
    });

    return items;
  }

  function ntExtractLocationFromAlias(alias) {
    let country = "";
    let region = "";
    let city = "";
    if (!alias) return { country, region, city };

    const countries = [
      "日本", "韩国", "新加坡", "美国", "英国", "德国", "法国", "加拿大",
      "澳大利亚", "俄罗斯", "印度", "巴西", "墨西哥", "意大利", "西班牙",
      "荷兰", "瑞士", "瑞典", "挪威", "丹麦", "芬兰", "波兰", "土耳其",
      "泰国", "越南", "马来西亚", "印度尼西亚", "菲律宾", "台湾", "香港",
      "澳门", "中国", "南非", "埃及", "阿联酋", "沙特", "以色列", "伊朗",
      "巴基斯坦", "孟加拉国", "缅甸", "柬埔寨", "老挝", "尼泊尔", "斯里兰卡",
    ];
    const cities = [
      "东京", "大阪", "首尔", "釜山", "新加坡", "纽约", "洛杉矶", "旧金山",
      "芝加哥", "伦敦", "巴黎", "柏林", "法兰克福", "阿姆斯特丹", "苏黎世",
      "斯德哥尔摩", "奥斯陆", "哥本哈根", "赫尔辛基", "华沙", "伊斯坦布尔",
      "曼谷", "河内", "胡志明市", "吉隆坡", "雅加达", "马尼拉", "台北",
      "香港", "澳门", "北京", "上海", "广州", "深圳", "成都", "杭州",
      "约翰内斯堡", "开罗", "迪拜", "利雅得", "特拉维夫", "德黑兰",
      "卡拉奇", "达卡", "仰光", "金边", "万象", "加德满都", "科伦坡",
    ];

    for (const countryName of countries) {
      if (alias.includes(countryName)) {
        country = countryName;
        break;
      }
    }
    for (const cityName of cities) {
      if (alias.includes(cityName)) {
        city = cityName;
        break;
      }
    }
    if (!city) {
      const cityMatch = alias.match(/^([\u4e00-\u9fa5]+)/);
      if (
        cityMatch &&
        cityMatch[1] &&
        !countries.includes(cityMatch[1]) &&
        !cities.includes(cityMatch[1])
      ) {
        city = cityMatch[1];
      }
    }
    if (country) region = country;
    else if (city) region = city;

    return { country, region, city };
  }

  function ntParseManualInput(text) {
    const results = [];
    const lines = String(text).split(/\r?\n/);
    const protocolPattern = /^(https?):\/\//i;
    const vlessPattern = /^vless:\/\/([^@]+)@([^:]+):(\d+)\?[^#]*#(.+)$/i;

    const ipPortPatterns = [
      // IP:端口 / 域名:端口
      /(?:https?:\/\/)?((?:\d{1,3}\.){3}\d{1,3}|[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}):(\d{1,5})/i,
      // IP 端口（空格分隔）
      /(?:https?:\/\/)?((?:\d{1,3}\.){3}\d{1,3}|[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\s+(\d{1,5})/i,
      // IP-端口
      /(?:https?:\/\/)?((?:\d{1,3}\.){3}\d{1,3}|[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})-(\d{1,5})/i,
      // IP|端口
      /(?:https?:\/\/)?((?:\d{1,3}\.){3}\d{1,3}|[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\|(\d{1,5})/i,
    ];

    for (let line of lines) {
      line = line.trim();
      if (!line || line.startsWith("#")) continue;

      const vlessMatch = line.match(vlessPattern);
      if (vlessMatch) {
        const ip = vlessMatch[2];
        const port = vlessMatch[3];
        let alias = vlessMatch[4];
        try {
          alias = decodeURIComponent(alias);
        } catch (e) {
          // 保留原始别名
        }
        const locationInfo = ntExtractLocationFromAlias(alias);
        results.push({
          ip,
          port,
          protocol: "vless",
          original: line,
          url: line,
          country: locationInfo.country,
          region: locationInfo.region,
          city: locationInfo.city,
          alias,
        });
        continue;
      }

      const items = ntSplitLineItems(line);
      for (let item of items) {
        item = item.trim();
        if (!item || item.startsWith("#")) continue;

        let ip = "";
        let port = "";
        let protocol = "tcp";
        const original = item;

        if (protocolPattern.test(item)) {
          protocol = item.match(protocolPattern)[1].toLowerCase();
          item = item.replace(protocolPattern, "");
        }

        let matched = false;
        for (const pattern of ipPortPatterns) {
          const match = item.match(pattern);
          if (match) {
            const candidatePort = parseInt(match[2], 10);
            if (candidatePort >= 1 && candidatePort <= 65535) {
              ip = match[1].trim();
              port = String(candidatePort);
              matched = true;
              break;
            }
          }
        }

        if (!matched) {
          const genericMatch = item.match(
            /(?:https?:\/\/)?((?:\d{1,3}\.){3}\d{1,3}|[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}).*?(\d{1,5})/i,
          );
          if (genericMatch) {
            const candidatePort = parseInt(genericMatch[2], 10);
            if (candidatePort >= 1 && candidatePort <= 65535) {
              ip = genericMatch[1].trim();
              port = String(candidatePort);
              matched = true;
            }
          }
        }

        if (matched && ip && port) {
          ip = ntCleanIp(ip);
          results.push({
            ip,
            port,
            protocol,
            original,
            url:
              protocol === "tcp"
                ? `http://${ip}:${port}`
                : `${protocol}://${ip}:${port}`,
            country: "",
            region: "",
            city: "",
          });
        }
      }
    }

    return results;
  }

  // ==================== IP 端口转 CSV：渲染与导出 ====================

  function ntCsvEscape(value) {
    const str = value == null ? "" : String(value);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function ntGetColumnValue(item, column) {
    if (column === "ip") return item.ip || "";
    if (column === "port") return item.port || "";
    if (column === "protocol") return item.protocol || "";
    if (column === "url") return item.url || "";
    if (column === "original") return item.original || "";
    if (column === "source") return item.fileName || item.source || "";
    if (column === "country") return item.country || "";
    if (column === "region") return item.region || "";
    if (column === "city") return item.city || "";
    return "";
  }

  function ntBuildCsvContent(items, columns) {
    const rows = [columns.map(ntCsvEscape).join(",")];
    items.forEach((item) => {
      rows.push(
        columns.map((column) => ntCsvEscape(ntGetColumnValue(item, column))).join(","),
      );
    });
    return rows.join("\n") + "\n";
  }

  function ntRenderCsvTable(container, items, columns) {
    const table = document.createElement("table");
    table.className = "nt-csv-table";

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    columns.forEach((column) => {
      const th = document.createElement("th");
      th.textContent = NT_COLUMN_LABELS[column] || column;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    items.forEach((item) => {
      const tr = document.createElement("tr");
      columns.forEach((column) => {
        const td = document.createElement("td");
        td.textContent = ntGetColumnValue(item, column);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);

    container.replaceChildren(table);
  }

  function ntHandleConvert() {
    const inputText = ntEls.manualInput.value.trim();
    if (!inputText) {
      ntNotify("转换失败", "请输入IP和端口数据", "warning");
      return;
    }

    const items = ntParseManualInput(inputText);
    if (!items.length) {
      ntClearManualResult();
      ntNotify("转换完成", "未找到有效的IP和端口数据", "warning");
      ntLog("手动转换", "未找到有效的IP和端口数据", "warning");
      return;
    }

    const columns = ntEls.outputColumns.value.split(",");
    const csvContent = ntBuildCsvContent(items, columns);

    ntRenderCsvTable(ntEls.manualCsvPreview, items, columns);
    ntEls.manualResultStats.textContent = `${items.length} 个项目`;
    ntEls.manualResultSection.hidden = false;
    ntState.manualCsv = csvContent;

    const message = `成功从输入中解析到 ${items.length} 个有效的IP和端口组合`;
    ntNotify("转换成功", message, "success");
    ntLog("手动转换", message, "success");
  }

  function ntDownloadManualCsv() {
    if (!ntState.manualCsv) {
      ntNotify("下载失败", "请先转换IP和端口数据", "warning");
      return;
    }
    const fileName = `手动转换_${ntTimestamp()}.csv`;
    // BOM 保证 Excel 正确识别 UTF-8
    ntDownloadFile(
      "\ufeff" + ntState.manualCsv,
      fileName,
      "text/csv;charset=utf-8",
    );
    ntNotify("下载成功", `已下载 ${fileName}`, "success");
    ntLog("下载文件", `手动转换CSV ${fileName} 已下载`, "success");
  }

  function ntClearManualResult() {
    ntState.manualCsv = "";
    ntEls.manualCsvPreview.replaceChildren();
    ntEls.manualResultStats.textContent = "0 个项目";
    ntEls.manualResultSection.hidden = true;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initNodeTools);
  } else {
    initNodeTools();
  }
})();