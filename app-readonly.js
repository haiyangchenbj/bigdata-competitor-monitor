(function () {
  "use strict";

  var TABLE_KEYS = ["competitors", "product_map", "sources", "observations", "brand_signals"];
  var DATA = {
    competitors: [],
    product_map: [],
    sources: [],
    observations: [],
    brand_signals: []
  };
  var BRAND_TOPICS = [
    "品牌命名与架构",
    "理念与价值主张",
    "整体品牌定位",
    "整体品牌叙事",
    "重点产品定位调整",
    "支撑整体主张的品牌活动",
    "管理层整体品牌表达",
    "其他整体品牌信息"
  ];
  var PRODUCT_POSITION_TOPIC = "重点产品定位调整";
  var NARRATIVE_VISIBLE = 6;
  var narrativeExpanded = false;
  var $ = function (selector, root) { return (root || document).querySelector(selector); };
  var $$ = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); };
  var field = function (row, name) { return row && row[name] != null ? String(row[name]) : ""; };
  var text = function (value) { return value == null ? "" : String(value); };

  function node(tag, className, value) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (value != null) el.textContent = text(value);
    return el;
  }

  function safeUrl(value) {
    try {
      var url = new URL(value);
      return url.protocol === "https:" ? url.href : "";
    } catch (error) { return ""; }
  }

  function dateText(value) {
    if (!value) return "未记录";
    var date = new Date(value);
    return isNaN(date.getTime()) ? text(value) : new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  }

  function pill(label, kind) {
    return node("span", "pill" + (kind ? " " + kind : ""), label || "未标注");
  }

  function appendLink(parent, url, label) {
    var href = safeUrl(url);
    if (!href) {
      parent.appendChild(node("span", "muted-small", label || "链接待核验"));
      return;
    }
    var link = node("a", "source-link", label || "查看原文");
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    parent.appendChild(link);
  }

  function options(select, values, firstLabel) {
    if (!select) return;
    var old = select.value;
    select.textContent = "";
    var first = document.createElement("option");
    first.value = "";
    first.textContent = firstLabel || "全部";
    select.appendChild(first);
    values.forEach(function (item) {
      var option = document.createElement("option");
      option.value = item.value;
      option.textContent = item.label;
      select.appendChild(option);
    });
    if (values.some(function (item) { return item.value === old; })) select.value = old;
  }

  function table(headers, rows) {
    var wrapper = node("div", "table-wrap");
    if (!rows.length) {
      var empty = node("div", "empty-state");
      empty.appendChild(node("div", "empty-mark", "0"));
      empty.appendChild(node("strong", "", "当前没有记录"));
      empty.appendChild(node("p", "", "该表目前为空；页面会展示数据状态，不用示例内容填充。"));
      wrapper.appendChild(empty);
      return wrapper;
    }
    var tbl = document.createElement("table");
    var thead = document.createElement("thead");
    var headRow = document.createElement("tr");
    headers.forEach(function (header) { headRow.appendChild(node("th", "", header)); });
    thead.appendChild(headRow);
    tbl.appendChild(thead);
    var body = document.createElement("tbody");
    rows.forEach(function (cells) {
      var tr = document.createElement("tr");
      cells.forEach(function (cell) {
        var td = document.createElement("td");
        if (cell && cell.nodeType) td.appendChild(cell);
        else td.textContent = text(cell);
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    tbl.appendChild(body);
    wrapper.appendChild(tbl);
    return wrapper;
  }

  function readFromSnapshot() {
    var path = document.documentElement.getAttribute("data-public-data") || "./data/site.json";
    return fetch(path, { cache: "no-store" }).then(function (response) {
      if (!response.ok) throw new Error("公开数据文件读取失败");
      return response.json();
    }).then(function (payload) {
      if (!payload || !payload.tables) throw new Error("公开数据结构不完整");
      TABLE_KEYS.forEach(function (key) {
        var rows = payload.tables[key];
        if (!Array.isArray(rows)) throw new Error("公开数据缺少表：" + key);
        DATA[key] = rows;
      });
      var stamp = payload.meta && payload.meta.updatedAt ? "公开数据更新于 " + dateText(payload.meta.updatedAt) : "公开只读数据快照";
      if (document.getElementById("last-check")) document.getElementById("last-check").textContent = stamp;
    });
  }

  function brandDate(row) {
    var raw = field(row, "发布时间") || field(row, "发现时间");
    var match = raw.match(/\d{4}-\d{2}-\d{2}/);
    return match ? match[0] : "";
  }

  function brandDateNote(row) {
    var raw = field(row, "发布时间");
    return raw.indexOf("核验日") >= 0 ? "核验日" : "";
  }

  function brandSorted(rows) {
    return rows.slice().sort(function (a, b) {
      return brandDate(b).localeCompare(brandDate(a)) || field(b, "发现时间").localeCompare(field(a, "发现时间"));
    });
  }

  function brandMeta(row) {
    var meta = node("div", "focus-meta");
    meta.appendChild(node("span", "focus-company", field(row, "公司名称")));
    meta.appendChild(pill(field(row, "品牌主题") || "未分类"));
    var stamp = brandDate(row);
    if (stamp) meta.appendChild(node("span", "", stamp + (brandDateNote(row) ? "（核验日）" : "")));
    return meta;
  }

  function brandFoot(row) {
    var foot = node("div", "focus-foot");
    var context = [field(row, "传播渠道"), field(row, "活动/项目名称")].filter(Boolean).join(" · ");
    if (context) foot.appendChild(node("span", "", context));
    var grade = field(row, "证据等级");
    if (grade) foot.appendChild(pill(grade.split("｜")[0], grade.indexOf("A") === 0 ? "done" : "pending"));
    appendLink(foot, field(row, "原文链接"), field(row, "来源名称") || "查看原文");
    return foot;
  }

  function renderBrandNarrative() {
    var host = $("#brand-narrative-list");
    if (!host) return;
    host.textContent = "";
    // Any brand signal not classified as product positioning is shown in the narrative panel so nothing is silently dropped.
    var rows = brandSorted(DATA.brand_signals.filter(function (row) { return field(row, "品牌主题") !== PRODUCT_POSITION_TOPIC; }));
    var count = $("#brand-narrative-count");
    if (count) count.textContent = rows.length ? rows.length + " 条" : "暂无";
    if (!rows.length) {
      var empty = node("div", "empty-state");
      empty.appendChild(node("div", "empty-mark", "✳"));
      empty.appendChild(node("strong", "", "暂无整体品牌层记录"));
      empty.appendChild(node("p", "", "新增记录应聚焦品牌名称、理念价值、整体定位或品牌叙事。"));
      host.appendChild(empty);
      return;
    }
    var visible = narrativeExpanded ? rows : rows.slice(0, NARRATIVE_VISIBLE);
    visible.forEach(function (row) {
      var item = node("article", "focus-item");
      item.appendChild(brandMeta(row));
      item.appendChild(node("h3", "focus-title", field(row, "信号标题")));
      item.appendChild(node("p", "focus-claim", field(row, "核心表达")));
      if (field(row, "传播摘要")) item.appendChild(node("p", "focus-context", field(row, "传播摘要")));
      item.appendChild(brandFoot(row));
      host.appendChild(item);
    });
    if (rows.length > NARRATIVE_VISIBLE) {
      var more = node("button", "section-link", narrativeExpanded ? "收起" : "展开其余 " + (rows.length - NARRATIVE_VISIBLE) + " 条");
      more.type = "button";
      more.addEventListener("click", function () {
        narrativeExpanded = !narrativeExpanded;
        renderBrandNarrative();
      });
      host.appendChild(more);
    }
  }

  function renderBrandProduct() {
    var host = $("#brand-product-list");
    if (!host) return;
    host.textContent = "";
    var rows = brandSorted(DATA.brand_signals.filter(function (row) { return field(row, "品牌主题") === PRODUCT_POSITION_TOPIC; }));
    var count = $("#brand-product-count");
    if (count) count.textContent = rows.length ? rows.length + " 条" : "暂无";
    if (!rows.length) {
      var empty = node("div", "empty-state");
      empty.appendChild(node("div", "empty-mark", "0"));
      empty.appendChild(node("strong", "", "暂无重点产品定位调整"));
      empty.appendChild(node("p", "", "重点产品重新定位时登记于此。"));
      host.appendChild(empty);
      return;
    }
    rows.forEach(function (row) {
      var item = node("article", "side-item");
      item.appendChild(brandMeta(row));
      item.appendChild(node("h3", "side-title", field(row, "信号标题")));
      if (field(row, "核心表达")) item.appendChild(node("p", "side-claim", field(row, "核心表达")));
      item.appendChild(brandFoot(row));
      host.appendChild(item);
    });
  }

  function renderBrandMatrix() {
    var host = $("#brand-company-matrix");
    if (!host) return;
    host.textContent = "";
    var groups = {};
    DATA.brand_signals.forEach(function (row) {
      var name = field(row, "公司名称") || "未标注公司";
      if (!groups[name]) groups[name] = [];
      groups[name].push(row);
    });
    var names = Object.keys(groups).sort(function (a, b) {
      return brandDate(brandSorted(groups[b])[0]).localeCompare(brandDate(brandSorted(groups[a])[0])) || a.localeCompare(b, "zh-CN");
    });
    if (!names.length) {
      var empty = node("div", "empty-state");
      empty.appendChild(node("div", "empty-mark", "✳"));
      empty.appendChild(node("strong", "", "品牌观察库为空"));
      empty.appendChild(node("p", "", "该表目前为空。"));
      host.appendChild(empty);
      return;
    }
    host.appendChild(table(["竞品", "最新品牌层表达", "主题", "时间", "原文"], names.map(function (name) {
      var rows = brandSorted(groups[name]);
      var lead = rows[0];
      var cell = node("div", "");
      cell.appendChild(node("strong", "", field(lead, "信号标题")));
      if (field(lead, "核心表达")) cell.appendChild(node("div", "matrix-lead", field(lead, "核心表达")));
      var others = rows.slice(1).map(function (row) { return brandDate(row) + "　" + field(row, "信号标题"); });
      if (others.length) cell.appendChild(node("div", "matrix-others", "同期：" + others.join("；")));
      var link = node("div", "");
      appendLink(link, field(lead, "原文链接"), field(lead, "来源名称") || "查看原文");
      var stamp = brandDate(lead);
      return [name, cell, field(lead, "品牌主题") || "未分类", stamp ? stamp + (brandDateNote(lead) ? "（核验日）" : "") : "未记录", link];
    })));
  }

  function renderMetrics() {
    var eventCount = $("#event-count");
    if (eventCount) eventCount.textContent = DATA.observations.length + " 条";
    var brandCount = $("#brand-signal-count");
    if (brandCount) brandCount.textContent = DATA.brand_signals.length + " 条";
  }

  function marketRecent(rows) {
    return rows.slice().sort(function (a, b) {
      var aDate = field(a, "发布时间") || field(a, "发现时间");
      var bDate = field(b, "发布时间") || field(b, "发现时间");
      return bDate.localeCompare(aDate) || field(b, "发现时间").localeCompare(field(a, "发现时间"));
    });
  }

  function renderRecent() {
    var host = $("#recent-events");
    if (!host) return;
    host.textContent = "";
    var rows = marketRecent(DATA.observations).slice(0, 6);
    if (!rows.length) {
      var empty = node("div", "empty-state");
      empty.appendChild(node("div", "empty-mark", "0"));
      empty.appendChild(node("strong", "", "事件库为空"));
      empty.appendChild(node("p", "", "该表目前为空。"));
      host.appendChild(empty);
      return;
    }
    rows.forEach(function (row) {
      var item = node("article", "compact-event");
      item.appendChild(node("h3", "compact-event-title", field(row, "标题")));
      var meta = node("div", "compact-event-meta");
      meta.appendChild(node("span", "", field(row, "竞品公司") + " · " + dateText(field(row, "发布时间") || field(row, "发现时间"))));
      var grade = field(row, "证据等级") || "未标注";
      meta.appendChild(pill(grade.split("｜")[0], grade.indexOf("A") === 0 ? "done" : "pending"));
      appendLink(meta, field(row, "原文链接"), "原文");
      item.appendChild(meta);
      item.appendChild(node("div", "compact-event-map", field(row, "竞品产品") + " → 腾讯云 " + field(row, "腾讯云产品线")));
      host.appendChild(item);
    });
  }

  function renderThemes() {
    var host = $("#theme-breakdown");
    if (!host) return;
    host.textContent = "";
    var counts = {};
    DATA.observations.forEach(function (row) { var theme = field(row, "主题") || "未分类"; counts[theme] = (counts[theme] || 0) + 1; });
    var values = Object.keys(counts).map(function (theme) { return { theme: theme, count: counts[theme] }; }).sort(function (a, b) { return b.count - a.count || a.theme.localeCompare(b.theme, "zh-CN"); }).slice(0, 5);
    if (!values.length) { host.appendChild(node("div", "empty-state", "暂无事件主题记录")); return; }
    values.forEach(function (value) {
      var item = node("div", "priority-item");
      var dot = node("span", "priority-dot");
      dot.setAttribute("aria-hidden", "true");
      item.appendChild(dot);
      item.appendChild(node("span", "", value.theme));
      item.appendChild(node("strong", "", value.count));
      host.appendChild(item);
    });
  }

  function renderBrandSummary() {
    renderBrandNarrative();
    renderBrandProduct();
    renderBrandMatrix();
  }

  function renderCompanyFilters() {
    var companies = DATA.competitors.map(function (row) { return { value: field(row, "竞品编码"), label: field(row, "公司名称") }; });
    options($("#event-company-filter"), companies, "全部竞品");
    options($("#brand-company-filter"), companies, "全部公司");
    options($("#company-role-filter"), Array.from(new Set(DATA.competitors.map(function (row) { return field(row, "竞争角色"); }).filter(Boolean))).map(function (value) { return { value: value, label: value }; }), "全部角色");
    options($("#event-theme-filter"), Array.from(new Set(DATA.observations.map(function (row) { return field(row, "主题"); }).filter(Boolean))).map(function (value) { return { value: value, label: value }; }), "全部主题");
    var brandTopics = Array.from(new Set(BRAND_TOPICS.concat(DATA.brand_signals.map(function (row) { return field(row, "品牌主题"); }).filter(Boolean))));
    options($("#brand-topic-filter"), brandTopics.map(function (value) { return { value: value, label: value }; }), "全部品牌主题");
  }

  function renderEvents() {
    var host = $("#event-table-wrap");
    if (!host) return;
    host.textContent = "";
    var term = ($("#event-search").value || "").toLocaleLowerCase("zh-CN");
    var company = $("#event-company-filter").value;
    var theme = $("#event-theme-filter").value;
    var rows = marketRecent(DATA.observations).filter(function (row) {
      var bag = ["标题", "竞品公司", "竞品产品", "腾讯云产品线", "主题"].map(function (key) { return field(row, key); }).join(" ").toLocaleLowerCase("zh-CN");
      return (!term || bag.indexOf(term) >= 0) && (!company || field(row, "竞品编码") === company) && (!theme || field(row, "主题") === theme);
    });
    host.appendChild(table(["事件 / 主题", "公司与产品映射", "发布时间", "证据", "原文"], rows.map(function (row) {
      var title = node("div", "");
      title.appendChild(node("strong", "", field(row, "标题")));
      title.appendChild(node("div", "muted-small", field(row, "主题") + " · " + field(row, "事件类型")));
      var companyCell = node("div", "");
      companyCell.appendChild(node("strong", "", field(row, "竞品公司")));
      companyCell.appendChild(node("div", "muted-small", field(row, "竞品产品") + " → " + field(row, "腾讯云产品线")));
      var source = node("div", "");
      appendLink(source, field(row, "原文链接"), "查看原文");
      return [title, companyCell, dateText(field(row, "发布时间") || field(row, "发现时间")), pill(field(row, "证据等级"), field(row, "证据等级").indexOf("A") === 0 ? "done" : "pending"), source];
    })));
  }

  function renderCompanies() {
    var host = $("#company-grid");
    if (!host) return;
    host.textContent = "";
    var term = ($("#company-search").value || "").toLocaleLowerCase("zh-CN");
    var role = $("#company-role-filter").value;
    var rows = DATA.competitors.filter(function (row) {
      var bag = [field(row, "公司名称"), field(row, "竞争角色"), field(row, "监测边界")].join(" ").toLocaleLowerCase("zh-CN");
      return (!term || bag.indexOf(term) >= 0) && (!role || field(row, "竞争角色") === role);
    });
    rows.forEach(function (row) {
      var code = field(row, "竞品编码");
      var card = node("article", "company-block");
      var top = node("div", "company-top");
      var name = node("div", "");
      name.appendChild(node("h3", "company-name", field(row, "公司名称")));
      name.appendChild(node("p", "company-region", field(row, "适用区域")));
      top.appendChild(name);
      top.appendChild(pill(field(row, "状态"), field(row, "状态") === "已纳入" ? "done" : "pending"));
      card.appendChild(top);
      card.appendChild(node("p", "company-boundary", field(row, "监测边界")));
      var mapping = node("div", "mapping-list");
      DATA.product_map.filter(function (item) { return field(item, "竞品编码") === code; }).forEach(function (item) {
        mapping.appendChild(node("span", "map-chip", field(item, "竞品产品") + " → " + field(item, "腾讯云产品线")));
      });
      card.appendChild(mapping);
      host.appendChild(card);
    });
    renderMappings();
  }

  function renderMappings() {
    var host = $("#mapping-table-wrap");
    if (!host) return;
    host.textContent = "";
    host.appendChild(table(["竞品", "竞品产品", "腾讯云产品线", "主题", "竞争角色", "启用条件"], DATA.product_map.map(function (row) {
      return [field(row, "竞品公司"), field(row, "竞品产品"), field(row, "腾讯云产品线"), field(row, "场景主题"), field(row, "关系类型"), field(row, "启用条件")];
    })));
  }

  function renderBrandSignals() {
    var term = ($("#brand-search").value || "").toLocaleLowerCase("zh-CN");
    var company = $("#brand-company-filter").value;
    var topic = $("#brand-topic-filter").value;
    var rows = DATA.brand_signals.filter(function (row) {
      var bag = ["信号标题", "公司名称", "核心表达", "传播摘要", "目标受众", "传播渠道", "活动/项目名称"].map(function (key) { return field(row, key); }).join(" ").toLocaleLowerCase("zh-CN");
      return (!term || bag.indexOf(term) >= 0) && (!company || field(row, "竞品编码") === company) && (!topic || field(row, "品牌主题") === topic);
    });
    var host = $("#brand-signal-list");
    if (!host) return;
    host.textContent = "";
    if (!rows.length) {
      var empty = node("div", "empty-state");
      empty.appendChild(node("div", "empty-mark", "✳"));
      empty.appendChild(node("strong", "", DATA.brand_signals.length ? "当前筛选下没有品牌信号" : "品牌观察库为空"));
      empty.appendChild(node("p", "", DATA.brand_signals.length ? "调整搜索词或筛选条件。" : "该表目前为空。"));
      host.appendChild(empty);
      return;
    }
    brandSorted(rows).forEach(function (row) {
      var card = node("article", "brand-signal-card");
      card.appendChild(brandMeta(row));
      card.appendChild(node("h3", "", field(row, "信号标题")));
      card.appendChild(node("p", "", field(row, "核心表达")));
      var context = [field(row, "目标受众") ? "受众：" + field(row, "目标受众") : "", field(row, "传播渠道") ? "渠道：" + field(row, "传播渠道") : "", field(row, "活动/项目名称")].filter(Boolean).join(" · ");
      if (context) card.appendChild(node("div", "brand-signal-meta", context));
      if (field(row, "传播摘要")) card.appendChild(node("p", "", field(row, "传播摘要")));
      card.appendChild(brandFoot(row));
      host.appendChild(card);
    });
  }

  function renderSources() {
    var term = ($("#source-search").value || "").toLocaleLowerCase("zh-CN");
    var status = $("#source-status-filter").value;
    var statuses = Array.from(new Set(DATA.sources.map(function (row) { return field(row, "运行状态"); }).filter(Boolean)));
    options($("#source-status-filter"), statuses.map(function (value) { return { value: value, label: value }; }), "全部状态");
    if (status) $("#source-status-filter").value = status;
    var rows = DATA.sources.filter(function (row) {
      var bag = ["来源名称", "竞品编码", "来源类型", "可证明范围"].map(function (key) { return field(row, key); }).join(" ").toLocaleLowerCase("zh-CN");
      return (!term || bag.indexOf(term) >= 0) && (!status || field(row, "运行状态") === status);
    });
    var host = $("#source-table-wrap");
    if (!host) return;
    host.textContent = "";
    host.appendChild(table(["来源 / 公司", "可证明范围", "建议频率", "运行状态", "最近检查"], rows.map(function (row) {
      var source = node("div", "");
      source.appendChild(node("strong", "", field(row, "来源名称")));
      source.appendChild(node("div", "muted-small", field(row, "竞品编码") + " · " + field(row, "来源类型")));
      appendLink(source, field(row, "来源链接"), "打开来源");
      var runStatus = field(row, "运行状态");
      var badgeKind = (runStatus === "正常" || runStatus === "已试跑") ? "done" : "pending";
      return [source, field(row, "可证明范围"), field(row, "建议频率"), pill(runStatus, badgeKind), field(row, "最近检查") || "尚未试跑"];
    })));
  }

  function renderAll() {
    var error = $("#error-banner");
    if (error) { error.textContent = ""; error.style.display = "none"; }
    renderMetrics();
    renderRecent();
    renderThemes();
    renderCompanyFilters();
    renderEvents();
    renderCompanies();
    renderSources();
    renderBrandSummary();
    renderBrandSignals();
  }

  function bindEvents() {
    $$(".nav-button").forEach(function (button) {
      button.addEventListener("click", function () {
        var name = button.dataset.view;
        $$(".view").forEach(function (view) { view.classList.toggle("active", view.id === "view-" + name); });
        $$(".nav-button").forEach(function (item) {
          if (item === button) item.setAttribute("aria-current", "page");
          else item.removeAttribute("aria-current");
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
    $$('[data-nav]').forEach(function (button) {
      button.addEventListener("click", function () {
        var target = button.dataset.nav;
        var nav = $('.nav-button[data-view="' + target + '"]');
        if (nav) nav.click();
      });
    });
    ["#event-search", "#event-company-filter", "#event-theme-filter"].forEach(function (selector) {
      var el = $(selector); if (el) el.addEventListener(selector === "#event-search" ? "input" : "change", renderEvents);
    });
    ["#company-search", "#company-role-filter"].forEach(function (selector) {
      var el = $(selector); if (el) el.addEventListener(selector === "#company-search" ? "input" : "change", renderCompanies);
    });
    ["#source-search", "#source-status-filter"].forEach(function (selector) {
      var el = $(selector); if (el) el.addEventListener(selector === "#source-search" ? "input" : "change", renderSources);
    });
    ["#brand-search", "#brand-company-filter", "#brand-topic-filter"].forEach(function (selector) {
      var el = $(selector); if (el) el.addEventListener(selector === "#brand-search" ? "input" : "change", renderBrandSignals);
    });
  }

  bindEvents();
  readFromSnapshot().then(renderAll).catch(function (error) {
    console.error("[public read-only] data load failed", error);
    var banner = $("#error-banner");
    if (banner) {
      banner.textContent = "数据加载失败。请刷新后重试；页面没有用演示数据替代真实数据。";
      banner.style.display = "block";
    }
    ["#event-count", "#brand-signal-count", "#brand-narrative-count", "#brand-product-count"].forEach(function (selector) {
      var el = $(selector); if (el) el.textContent = "—";
    });
  });
})();
