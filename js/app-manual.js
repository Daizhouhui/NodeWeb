// 手动转换工具：Vless 转换（Base64 / Clash YAML / IP:端口 TXT / IP/端口 CSV）
// 各输出类型共用同一个输入框与结果区，原有转换逻辑与数据字段保持兼容。
let manualVlessMode = "base64";

const manualVlessResultCache = {
  base64: null,
  yaml: null,
  ipport: null,
  csv: null,
};

function getManualVlessText() {
  const input = document.getElementById("vlessConvertInput");
  return input ? input.value.trim() : "";
}

function getManualVlessLines() {
  const input = getManualVlessText();
  if (!input) return [];
  return input
    .split(/\r?\n/)
    .filter((l) => l.trim().startsWith("vless://"));
}

function renderManualVlessResult() {
  const section = document.getElementById("vlessResultSection");
  const titleEl = document.getElementById("vlessResultTitle");
  const statsEl = document.getElementById("vlessResultStats");
  const outputEl = document.getElementById("vlessResultOutput");
  if (!section || !titleEl || !statsEl || !outputEl) return;

  const cache = manualVlessResultCache[manualVlessMode];
  if (!cache) {
    section.hidden = true;
    titleEl.textContent = "转换结果";
    statsEl.textContent = "";
    outputEl.textContent = "";
    return;
  }

  titleEl.textContent = cache.title;
  statsEl.textContent = cache.stats;
  outputEl.textContent = cache.content;
  section.hidden = false;
}

function showManualVlessResult(mode, title, stats, content) {
  manualVlessResultCache[mode] = { title, stats, content };
  if (manualVlessMode === mode) renderManualVlessResult();
}

function displayManualVlessPreview(title, stats, content) {
  const section = document.getElementById("vlessResultSection");
  const titleEl = document.getElementById("vlessResultTitle");
  const statsEl = document.getElementById("vlessResultStats");
  const outputEl = document.getElementById("vlessResultOutput");
  if (!section || !titleEl || !statsEl || !outputEl) return;
  titleEl.textContent = title;
  statsEl.textContent = stats;
  outputEl.textContent = content;
  section.hidden = false;
}

function setManualVlessMode(mode) {
  const modes = ["base64", "yaml", "ipport", "csv"];
  if (!modes.includes(mode)) return;
  manualVlessMode = mode;

  document
    .querySelectorAll("#vlessOutputModes .nt-output-mode")
    .forEach((btn) => {
      const active = btn.getAttribute("data-mode") === mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

  const yamlOptions = document.getElementById("vlessYamlOptions");
  const csvOptions = document.getElementById("vlessCsvOptions");
  if (yamlOptions) yamlOptions.hidden = mode !== "yaml";
  if (csvOptions) csvOptions.hidden = mode !== "csv";

  document.querySelectorAll("#vlessResultSection .nt-yaml-only").forEach((el) => {
    el.hidden = mode !== "yaml";
  });

  renderManualVlessResult();
}

function convertManualVless() {
  if (manualVlessMode === "base64") return convertManualToBase64();
  if (manualVlessMode === "yaml") return convertManualToYaml();
  if (manualVlessMode === "ipport") return convertManualToIpPort();
  if (manualVlessMode === "csv") return convertManualToCsv();
}

function initManualVlessTool() {
  const modeBox = document.getElementById("vlessOutputModes");
  if (!modeBox) return;

  modeBox.querySelectorAll(".nt-output-mode").forEach((btn) => {
    btn.addEventListener("click", () => {
      setManualVlessMode(btn.getAttribute("data-mode"));
    });
  });

  const convertBtn = document.getElementById("vlessConvertBtn");
  if (convertBtn) {
    convertBtn.addEventListener("click", convertManualVless);
  }

  const copyBtn = document.getElementById("copyVlessResultBtn");
  if (copyBtn) {
    copyBtn.addEventListener("click", copyManualVlessResult);
  }

  const downloadBtn = document.getElementById("downloadVlessResultBtn");
  if (downloadBtn) {
    downloadBtn.addEventListener("click", downloadManualVlessResult);
  }

  setManualVlessMode(manualVlessMode);
}

// ==================== 转Base64 ====================

function convertManualToBase64() {
  const input = getManualVlessText();
  if (!input) {
    showNotification(
      "转换失败",
      "请先粘贴Vless节点链接，每行一个vless://开头的链接",
      "error",
    );
    return;
  }

  const lines = getManualVlessLines();
  if (lines.length === 0) {
    showNotification(
      "转换失败",
      "未检测到有效vless链接，请确保每行以vless://开头",
      "error",
    );
    return;
  }

  const plain = lines.join("\n");
  // 使用 UTF-8 安全的 Base64 编码，兼容别名中含中文等非 ASCII 字符的节点
  data.manualBase64Content = utf8ToBase64(plain);

  showManualVlessResult(
    "base64",
    "Base64订阅",
    `成功转换 ${lines.length} 个节点`,
    data.manualBase64Content,
  );

  showNotification(
    "转换成功",
    `成功转换 ${lines.length} 个节点为Base64订阅，可用于导入客户端`,
    "success",
  );
  addLog(
    "转换节点",
    `成功转换 ${lines.length} 个节点为Base64订阅`,
    "success",
  );
}

// ==================== 转Clash YAML ====================

function convertManualToYaml() {
  const input = getManualVlessText();
  if (!input) {
    showNotification(
      "转换失败",
      "请先粘贴Vless节点链接，每行一个vless://开头的链接",
      "error",
    );
    return;
  }

  const lines = getManualVlessLines();
  if (lines.length === 0) {
    showNotification(
      "转换失败",
      "未检测到有效vless链接，请确保每行以vless://开头",
      "error",
    );
    return;
  }

  // 生成Clash YAML配置
  data.manualYamlContent = generateClashYAML(lines);

  showManualVlessResult(
    "yaml",
    "Clash YAML配置",
    `成功转换 ${lines.length} 个节点`,
    data.manualYamlContent,
  );

  showNotification(
    "转换成功",
    `成功转换 ${lines.length} 个节点为Clash YAML配置`,
    "success",
  );
  addLog(
    "转换节点",
    `成功转换 ${lines.length} 个节点为Clash YAML配置`,
    "success",
  );
}

// 测试Vless URL解析
function testVlessParse() {
  const input = getManualVlessText();
  if (!input) {
    showNotification("测试失败", "请先粘贴Vless节点链接进行测试", "error");
    return;
  }

  const lines = getManualVlessLines();
  if (lines.length === 0) {
    showNotification("测试失败", "未检测到有效vless链接", "error");
    return;
  }

  let successCount = 0;
  let failCount = 0;
  const results = [];

  lines.forEach((line, index) => {
    const parsed = parseVlessUrl(line.trim());
    if (parsed) {
      successCount++;
      results.push(
        `✅ 节点${index + 1}: ${parsed.name} (${parsed.server}:${parsed.port})`,
      );
    } else {
      failCount++;
      results.push(
        `❌ 节点${index + 1}: 解析失败 - ${line.substring(0, 50)}...`,
      );
    }
  });

  const resultText = results.join("\n");
  displayManualVlessPreview(
    "解析测试结果",
    `成功: ${successCount} 个，失败: ${failCount} 个`,
    `解析测试结果:\n成功: ${successCount} 个\n失败: ${failCount} 个\n\n${resultText}`,
  );

  if (failCount === 0) {
    showNotification(
      "测试成功",
      `所有 ${successCount} 个节点解析成功`,
      "success",
    );
  } else {
    showNotification(
      "测试完成",
      `成功: ${successCount} 个, 失败: ${failCount} 个`,
      "warning",
    );
  }
}

// 下载手动转换的YAML
function downloadManualYaml() {
  if (!data.manualYamlContent) {
    showNotification("下载失败", "请先转换Vless节点为YAML格式", "error");
    return;
  }

  const filename = `manual-clash-config-${new Date().toISOString().split("T")[0]}${getYamlExtension()}`;
  const blob = new Blob([data.manualYamlContent], {
    type: "application/x-yaml",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showNotification("下载成功", `${filename} 已下载`, "success");
  addLog("下载配置", `下载了手动转换的Clash YAML配置文件`, "success");
}

// 下载合并生成的YAML
function downloadMergedYaml() {
  if (!data.mergedYamlContent) {
    showNotification("下载失败", "请先合并节点生成YAML配置", "error");
    return;
  }

  const filename = `merged-clash-config-${new Date().toISOString().split("T")[0]}${getYamlExtension()}`;
  const blob = new Blob([data.mergedYamlContent], {
    type: "application/x-yaml",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showNotification("下载成功", `${filename} 已下载`, "success");
  addLog("下载配置", `下载了合并生成的Clash YAML配置文件`, "success");
}

// 下载本地生成的YAML
function downloadLocalYaml() {
  if (!data.localYamlContent) {
    showNotification("下载失败", "请先生成本地节点生成YAML配置", "error");
    return;
  }

  const filename = `local-clash-config-${new Date().toISOString().split("T")[0]}${getYamlExtension()}`;
  const blob = new Blob([data.localYamlContent], {
    type: "application/x-yaml",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showNotification("下载成功", `${filename} 已下载`, "success");
  addLog("下载配置", `下载了本地生成的Clash YAML配置文件`, "success");
}

// 上传手动转换的YAML配置到GitHub
async function uploadManualYaml() {
  if (!data.manualYamlContent) {
    showNotification("上传失败", "请先转换Vless节点为YAML格式", "error");
    return;
  }

  showLoading(true, "uploadYamlBtn");
  try {
    const token = getGithubToken();
    if (!token) {
      showNotification(
        "上传失败",
        "请先输入GitHub Token，否则无法上传文件",
        "error",
      );
      showLoading(false, "uploadYamlBtn");
      return;
    }

    const repo = getGithubRepo();
    if (!repo) {
      showNotification(
        "上传失败",
        "请先输入GitHub仓库名称，格式为：用户名/仓库名",
        "error",
      );
      showLoading(false, "uploadYamlBtn");
      return;
    }

    // 获取YAML文件名，默认值来自 config.js 的 clash.fileName
    const yamlFileName =
      document.getElementById("yamlFileName").value.trim() ||
      getClashFileName();

    // 使用通用上传函数
    const result = await uploadToGitHub(
      yamlFileName,
      utf8ToBase64(data.manualYamlContent),
      false, // YAML文件不需要Base64编码
      `上传手动转换的Clash YAML配置 - ${new Date().toLocaleString()}`,
      false, // YAML 配置文件不是订阅文件，不请求 Worker 订阅链接
    );

    // 标记缓存需要更新
    data.cache.needsUpdate = true;

    const message = result.isNew
      ? `✅ 新建YAML配置文件 ${yamlFileName} 成功！`
      : `✅ 更新YAML配置文件 ${yamlFileName} 成功！`;

    showNotification("上传成功", message, "success");
    addLog(
      "上传YAML配置",
      `${message} (SHA: ${result.sha.substring(0, 8)}...)`,
      "success",
    );

    // 显示订阅链接
    showGithubLink("yamlConfigLink", "yamlConfigUrl", result.githubIoUrl);
  } catch (e) {
    showNotification(
      "上传失败",
      "上传过程中发生错误: " + e.message,
      "error",
    );
    addLog("上传YAML配置", "上传失败: " + e.message, "error");
  } finally {
    showLoading(false, "uploadYamlBtn");
  }
}

// ==================== 转IP:端口 TXT ====================

function convertManualToIpPort() {
  const input = getManualVlessText();
  if (!input) {
    showNotification(
      "转换失败",
      "请先粘贴Vless节点链接，每行一个vless://开头的链接",
      "error",
    );
    return;
  }

  const lines = getManualVlessLines();
  if (lines.length === 0) {
    showNotification(
      "转换失败",
      "未检测到有效vless链接，请确保每行以vless://开头",
      "error",
    );
    return;
  }

  const ipPortList = [];
  lines.forEach((line) => {
    const match = line.match(/vless:\/\/[^@]+@([^:]+):(\d+)/);
    if (match) {
      const ip = match[1];
      const port = match[2];
      ipPortList.push(`${ip}:${port}`);
    }
  });

  if (ipPortList.length === 0) {
    showNotification(
      "转换失败",
      "无法从Vless链接中提取IP和端口",
      "error",
    );
    return;
  }

  data.manualIpPortContent = ipPortList.join("\n");

  showManualVlessResult(
    "ipport",
    "IP:端口列表",
    `成功提取 ${ipPortList.length} 个IP:端口组合`,
    data.manualIpPortContent,
  );

  showNotification(
    "转换成功",
    `成功提取 ${ipPortList.length} 个IP:端口组合`,
    "success",
  );
  addLog(
    "提取IP端口",
    `成功提取 ${ipPortList.length} 个IP:端口组合`,
    "success",
  );
}

// 下载IP:端口TXT文件
function downloadIpPortTxt() {
  if (!data.manualIpPortContent) {
    showNotification("下载失败", "请先提取IP:端口", "error");
    return;
  }

  const timestamp = new Date()
    .toISOString()
    .slice(0, 19)
    .replace(/:/g, "-");
  downloadBlob(data.manualIpPortContent, `ip_port_${timestamp}.txt`);
  showNotification("下载成功", "IP:端口文件已下载到本地", "success");
  addLog("下载文件", "IP:端口TXT文件已下载", "success");
}

// ==================== 转IP/端口 CSV（两列） ====================

function convertManualToCsv() {
  const input = getManualVlessText();
  if (!input) {
    showNotification(
      "转换失败",
      "请先粘贴Vless节点链接，每行一个vless://开头的链接",
      "error",
    );
    return;
  }

  const lines = getManualVlessLines();
  if (lines.length === 0) {
    showNotification(
      "转换失败",
      "未检测到有效vless链接，请确保每行以vless://开头",
      "error",
    );
    return;
  }

  const dedupeEl = document.getElementById("vlessCsvDedupe");
  const shouldDedupe = dedupeEl ? dedupeEl.checked : true;
  const seen = new Set();
  const rows = [];
  let duplicateCount = 0;
  let invalidCount = 0;

  lines.forEach((line) => {
    const match = line.match(/vless:\/\/[^@]+@([^:]+):(\d+)/);
    if (!match) {
      invalidCount++;
      return;
    }
    const ip = match[1];
    const port = match[2];
    const key = `${ip}:${port}`;
    if (shouldDedupe && seen.has(key)) {
      duplicateCount++;
      return;
    }
    seen.add(key);
    rows.push([ip, port]);
  });

  if (rows.length === 0) {
    showNotification(
      "转换失败",
      "无法从Vless链接中提取IP和端口",
      "error",
    );
    addLog("转换节点", "Vless转CSV失败：未提取到IP和端口", "error");
    return;
  }

  const csvLines = ["ip,port", ...rows.map((row) => row.join(","))];
  const csvContent = csvLines.join("\n") + "\n";
  data.manualVlessCsvContent = csvContent;

  const statsParts = [`成功解析 ${rows.length} 个IP和端口组合`];
  if (shouldDedupe && duplicateCount > 0) {
    statsParts.push(`已去除 ${duplicateCount} 条重复`);
  }
  if (invalidCount > 0) {
    statsParts.push(`忽略 ${invalidCount} 条无法解析的链接`);
  }

  showManualVlessResult(
    "csv",
    "IP/端口 CSV",
    statsParts.join("，"),
    csvLines.join("\n"),
  );

  const notifyParts = [`成功转换 ${rows.length} 个节点为IP/端口 CSV`];
  if (shouldDedupe && duplicateCount > 0) {
    notifyParts.push(`已去重 ${duplicateCount} 条`);
  }
  showNotification("转换成功", notifyParts.join("，"), "success");
  addLog("转换节点", notifyParts.join("，"), "success");
}

function downloadManualVlessCsvBlob(content, fileName) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ==================== 统一结果操作 ====================

function copyManualVlessResult() {
  const contentByMode = {
    base64: data.manualBase64Content,
    yaml: data.manualYamlContent,
    ipport: data.manualIpPortContent,
    csv: data.manualVlessCsvContent,
  };
  const content = contentByMode[manualVlessMode];
  if (!content) {
    showNotification("复制失败", "暂无转换结果，请先执行转换", "warning");
    return;
  }
  copyText(content);
}

function downloadManualVlessResult() {
  if (manualVlessMode === "yaml") {
    downloadManualYaml();
    return;
  }
  if (manualVlessMode === "ipport") {
    downloadIpPortTxt();
    return;
  }

  const timestamp = new Date()
    .toISOString()
    .slice(0, 19)
    .replace(/[:T]/g, "-");

  if (manualVlessMode === "base64") {
    if (!data.manualBase64Content) {
      showNotification("下载失败", "请先执行转换", "warning");
      return;
    }
    const filename = `manual_base64_${timestamp}.txt`;
    downloadBlob(data.manualBase64Content, filename);
    showNotification("下载成功", `${filename} 已下载`, "success");
    addLog("下载配置", "下载了手动转换的Base64订阅文件", "success");
    return;
  }

  if (manualVlessMode === "csv") {
    if (!data.manualVlessCsvContent) {
      showNotification("下载失败", "请先执行转换", "warning");
      return;
    }
    const filename = `vless_ip_port_${timestamp}.csv`;
    // BOM 保证 Excel 正确识别 UTF-8
    downloadManualVlessCsvBlob(
      "\ufeff" + data.manualVlessCsvContent,
      filename,
    );
    showNotification("下载成功", `${filename} 已下载`, "success");
    addLog("下载文件", `Vless转IP/端口CSV文件 ${filename} 已下载`, "success");
  }
}