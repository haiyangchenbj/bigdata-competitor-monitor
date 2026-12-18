(function () {
  "use strict";

  var TABLE_IDS = {
    competitors: "LX7cTeipv7QggiTNOhui9W",
    product_map: "PFI1AUdOsuykhXyQnFRzoP",
    sources: "pYKCZiewYZMnCu2oacDHAR",
    observations: "DDi1sSKWyytQwPhqzw97Rz",
    judgements: "SuUg6flYx7X42yLbNLpyas",
    actions: "GO7cBEQ90vT4tx77KsGRjz",
    brand_signals: "AGQVZpaiNLVfXEDra5AFZd"
  };
  var TABLE_KEYS = Object.keys(TABLE_IDS);
  var WORKBENCH_QUERIES = {
    competitors: function (db, cursor) { return db.query({ databaseId: "LX7cTeipv7QggiTNOhui9W", pageSize: 200, startCursor: cursor }).catch(function (error) { throw error; }); },
    product_map: function (db, cursor) { return db.query({ databaseId: "PFI1AUdOsuykhXyQnFRzoP", pageSize: 200, startCursor: cursor }).catch(function (error) { throw error; }); },
    sources: function (db, cursor) { return db.query({ databaseId: "pYKCZiewYZMnCu2oacDHAR", pageSize: 200, startCursor: cursor }).catch(function (error) { throw error; }); },
    observations: function (db, cursor) { return db.query({ databaseId: "DDi1sSKWyytQwPhqzw97Rz", pageSize: 200, startCursor: cursor }).catch(function (error) { throw error; }); },
    judgements: function (db, cursor) { return db.query({ databaseId: "SuUg6flYx7X42yLbNLpyas", pageSize: 200, startCursor: cursor }).catch(function (error) { throw error; }); },
    actions: function (db, cursor) { return db.query({ databaseId: "GO7cBEQ90vT4tx77KsGRjz", pageSize: 200, startCursor: cursor }).catch(function (error) { throw error; }); },
    brand_signals: function (db, cursor) { return db.query({ databaseId: "AGQVZpaiNLVfXEDra5AFZd", pageSize: 200, startCursor: cursor }).catch(function (error) { throw error; }); }
  };
  var DATA = {
    competitors: [], product_map: [], sources: [], observations: [],
    judgements: [], actions: [], brand_signals: []
  };
  var THEMES = ["数据接入", "实时计算", "湖仓/离线分析", "数据开发治理", "数仓/OLAP", "搜索/向量检索", "私有化/信创", "AI/Agent", "品牌叙事", "客户案例", "商业信息", "生态合作", "其他"];
  var BRAND_TOPICS = ["品牌命名与架构", "理念与价值主张", "整体品牌定位", "整体品牌叙事", "重点产品定位调整", "支撑整体主张的品牌活动", "管理层整体品牌表达", "其他整体品牌信息", "品牌定位", "核心叙事", "营销战役", "客户案例", "行业活动", "管理层表达", "生态合作", "产品发布与客户案例", "其他"];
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

  function allRows(db, key, cursor, acc, guard) {
    acc = acc || [];
    guard = guard || 0;
    if (guard > 100) return Promise.resolve(acc);
    return WORKBENCH_QUERIES[key](db, cursor).then(function (result) {
      var rows = result && Array.isArray(result.results) ? result.results : [];
      acc = acc.concat(rows);
      var next = result && result.nextCursor;
      if (result && result.hasMore && next && next !== cursor && rows.length) return allRows(db, key, next, acc, guard + 1);
      return acc;
    });
  }

  function readFromWorkbench() {
    var host = window.__SMART_PAGE__;
    var db = host && host.database;
    if (!db || typeof db.query !== "function") return Promise.reject(new Error("Workbench database unavailable"));
    return TABLE_KEYS.reduce(function (chain, key) {
      return chain.then(function () { return allRows(db, key).then(function (rows) { DATA[key] = rows; }); });
    }, Promise.resolve());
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

  function assessmentFor(eventId) {
    return DATA.judgements.filter(function (row) { return field(row, "事件编号") === eventId; });
  }

  function renderMetrics() {
    $("#metric-competitors").textContent = DATA.competitors.length;
    $("#metric-sources").textContent = DATA.sources.length;
    var pending = DATA.observations.filter(function (row) { return assessmentFor(field(row, "事件编号")).length === 0; }).length;
    $("#metric-pending").textContent = pending;
    $("#metric-actions").textContent = DATA.actions.length;
    var tested = DATA.sources.filter(function (row) { return ["正常", "已试跑"].indexOf(field(row, "运行状态")) >= 0; }).length;
    var untried = DATA.sources.filter(function (row) { return field(row, "运行状态") === "待试跑"; }).length;
    $("#source-health").textContent = tested + " 已试跑 / " + untried + " 待试跑";
    $("#verified-count").textContent = DATA.judgements.filter(function (row) { return field(row, "审核状态") === "已核实" || field(row, "置信状态") === "已核实"; }).length;
    $("#action-health").textContent = DATA.actions.length ? DATA.actions.length + " 条公开跟进" : "尚无跟进事项";
    $("#event-count").textContent = DATA.observations.length + " 条";
    $("#brand-signal-count").textContent = DATA.brand_signals.length + " 条品牌层信息";
  }

  function renderRecent() {
    var host = $("#recent-events");
    host.textContent = "";
    var rows = DATA.observations.slice().sort(function (a, b) { return field(b, "发现时间").localeCompare(field(a, "发现时间")); }).slice(0, 5);
    if (!rows.length) {
      var empty = node("div", "empty-state");
      empty.appendChild(node("div", "empty-mark", "0"));
      empty.appendChild(node("strong", "", "事件库为空"));
      empty.appendChild(node("p", "", "这里反映已登记的数据，不代表市场没有变化。"));
      host.appendChild(empty);
      return;
    }
    rows.forEach(function (row) {
      var item = node("div", "priority-item");
      var dot = node("span", "priority-dot");
      dot.setAttribute("aria-hidden", "true");
      var copy = node("span", "");
      copy.appendChild(node("strong", "", field(row, "标题")));
      copy.appendChild(node("div", "muted-small", field(row, "竞品公司") + " · " + field(row, "主题")));
      item.appendChild(dot);
      item.appendChild(copy);
      var judged = assessmentFor(field(row, "事件编号")).length > 0;
      item.appendChild(pill(judged ? "已关联研判" : "未关联研判", judged ? "done" : "pending"));
      host.appendChild(item);
    });
  }

  function renderThemes() {
    var host = $("#theme-breakdown");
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
    var mix = $("#brand-topic-mix");
    mix.textContent = "";
    var groups = [
      { label: "整体品牌定位与叙事", topics: ["整体品牌定位", "整体品牌叙事", "理念与价值主张", "品牌命名与架构"] },
      { label: "重点产品定位调整", topics: ["重点产品定位调整"] },
      { label: "品牌活动与管理层表达", topics: ["支撑整体主张的品牌活动", "管理层整体品牌表达"] },
      { label: "存量待重分类记录", topics: ["品牌定位", "核心叙事", "营销战役", "客户案例", "行业活动", "管理层表达", "生态合作", "产品发布与客户案例", "其他"] }
    ];
    groups.forEach(function (group) {
      var row = node("div", "brand-mix-row");
      row.appendChild(node("span", "", group.label));
      row.appendChild(node("strong", "", DATA.brand_signals.filter(function (item) { return group.topics.indexOf(field(item, "品牌主题")) >= 0; }).length));
      mix.appendChild(row);
    });
    var host = $("#brand-recent");
    host.textContent = "";
    var rows = DATA.brand_signals.slice().sort(function (a, b) { return field(b, "发布时间").localeCompare(field(a, "发布时间")); }).slice(0, 3);
    if (!rows.length) {
      var empty = node("div", "empty-state");
      empty.appendChild(node("div", "empty-mark", "✳"));
      empty.appendChild(node("strong", "", "暂无品牌观察记录"));
      empty.appendChild(node("p", "", "该表目前为空。"));
      host.appendChild(empty);
      return;
    }
    rows.forEach(function (row) {
      var card = node("article", "brand-signal-card");
      card.appendChild(node("div", "brand-signal-meta", field(row, "公司名称") + " · " + dateText(field(row, "发布时间"))));
      card.appendChild(node("h3", "", field(row, "信号标题")));
      card.appendChild(node("p", "", field(row, "核心表达")));
      host.appendChild(card);
    });
  }

  function renderCompanyFilters() {
    var companies = DATA.competitors.map(function (row) { return { value: field(row, "竞品编码"), label: field(row, "公司名称") }; });
    options($("#event-company-filter"), companies, "全部竞品");
    options($("#brand-company-filter"), companies, "全部公司");
    options($("#company-role-filter"), Array.from(new Set(DATA.competitors.map(function (row) { return field(row, "竞争角色"); }).filter(Boolean))).map(function (value) { return { value: value, label: value }; }), "全部角色");
    options($("#event-theme-filter"), Array.from(new Set(DATA.observations.map(function (row) { return field(row, "主题"); }).filter(Boolean))).map(function (value) { return { value: value, label: value }; }), "全部主题");
    options($("#brand-topic-filter"), BRAND_TOPICS.map(function (value) { return { value: value, label: value }; }), "全部品牌主题");
  }

  function renderEvents() {
    var host = $("#event-table-wrap");
    host.textContent = "";
    var term = ($("#event-search").value || "").toLocaleLowerCase("zh-CN");
    var company = $("#event-company-filter").value;
    var theme = $("#event-theme-filter").value;
    var rows = DATA.observations.filter(function (row) {
      var bag = ["标题", "竞品公司", "竞品产品", "腾讯云产品线", "主题"].map(function (key) { return field(row, key); }).join(" ").toLocaleLowerCase("zh-CN");
      return (!term || bag.indexOf(term) >= 0) && (!company || field(row, "竞品编码") === company) && (!theme || field(row, "主题") === theme);
    });
    host.appendChild(table(["事件 / 主题", "公司与产品映射", "发布时间", "证据", "研判状态", "原文"], rows.map(function (row) {
      var eventId = field(row, "事件编号");
      var title = node("div", "");
      title.appendChild(node("strong", "", field(row, "标题")));
      title.appendChild(node("div", "muted-small", field(row, "主题") + " · " + field(row, "事件类型")));
      var companyCell = node("div", "");
      companyCell.appendChild(node("strong", "", field(row, "竞品公司")));
      companyCell.appendChild(node("div", "muted-small", field(row, "竞品产品") + " → " + field(row, "腾讯云产品线")));
      var source = node("div", "");
      appendLink(source, field(row, "原文链接"), "查看原文");
      return [title, companyCell, dateText(field(row, "发布时间") || field(row, "发现时间")), pill(field(row, "证据等级"), field(row, "证据等级").indexOf("A") === 0 ? "done" : "pending"), pill(assessmentFor(eventId).length ? "已关联研判" : "未关联研判", "pending"), source];
    })));
    renderJudgements();
  }

  function renderJudgements() {
    var view = $("#view-events");
    var section = document.getElementById("public-judgements");
    if (!section) {
      section = node("section", "");
      section.id = "public-judgements";
      var heading = node("div", "section-head");
      var group = node("div", "");
      group.appendChild(node("h2", "", "人工研判"));
      group.appendChild(node("p", "", "与事件事实分列展示，保留研判结论、影响假设、复核状态与替代解释。"));
      heading.appendChild(group);
      section.appendChild(heading);
      var anchor = $("#event-table-wrap");
      anchor.parentNode.insertBefore(section, anchor.nextSibling);
    }
    var existing = section.querySelector(".table-wrap, .empty-state");
    if (existing) existing.remove();
    var rows = DATA.judgements.map(function (row) {
      var event = DATA.observations.find(function (item) { return field(item, "事件编号") === field(row, "事件编号"); });
      var ref = node("div", "");
      ref.appendChild(node("strong", "", event ? field(event, "标题") : field(row, "事件编号")));
      ref.appendChild(node("div", "muted-small", field(row, "事件编号")));
      return [ref, field(row, "研判结论"), field(row, "影响假设"), field(row, "置信状态") + " · " + field(row, "审核状态"), field(row, "复核人") + " · " + dateText(field(row, "复核日期")), field(row, "替代解释")];
    });
    section.appendChild(table(["关联事件", "研判结论", "影响假设", "置信 / 审核", "复核信息", "替代解释"], rows));
  }

  function renderCompanies() {
    var host = $("#company-grid");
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
    host.textContent = "";
    if (!rows.length) {
      var empty = node("div", "empty-state");
      empty.appendChild(node("div", "empty-mark", "✳"));
      empty.appendChild(node("strong", "", DATA.brand_signals.length ? "当前筛选下没有品牌信号" : "品牌观察库为空"));
      empty.appendChild(node("p", "", DATA.brand_signals.length ? "调整搜索词或筛选条件。" : "该表目前为空。"));
      host.appendChild(empty);
      return;
    }
    rows.forEach(function (row) {
      var card = node("article", "brand-signal-card");
      card.appendChild(node("div", "brand-signal-meta", field(row, "品牌主题") + " · " + field(row, "公司名称") + " · " + dateText(field(row, "发布时间"))));
      card.appendChild(node("h3", "", field(row, "信号标题")));
      card.appendChild(node("p", "", field(row, "核心表达")));
      var context = [field(row, "目标受众") ? "受众：" + field(row, "目标受众") : "", field(row, "传播渠道") ? "渠道：" + field(row, "传播渠道") : "", field(row, "活动/项目名称")].filter(Boolean).join(" · ");
      if (context) card.appendChild(node("div", "brand-signal-meta", context));
      if (field(row, "传播摘要")) card.appendChild(node("p", "", field(row, "传播摘要")));
      var link = node("div", "brand-signal-meta");
      appendLink(link, field(row, "原文链接"), field(row, "来源名称") || "查看原文");
      card.appendChild(link);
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
    host.textContent = "";
    host.appendChild(table(["来源 / 公司", "可证明范围", "建议频率", "运行状态", "最近检查"], rows.map(function (row) {
      var source = node("div", "");
      source.appendChild(node("strong", "", field(row, "来源名称")));
      source.appendChild(node("div", "muted-small", field(row, "竞品编码") + " · " + field(row, "来源类型")));
      appendLink(source, field(row, "来源链接"), "打开来源");
      return [source, field(row, "可证明范围"), field(row, "建议频率"), pill(field(row, "运行状态"), field(row, "运行状态") === "正常" ? "done" : "pending"), field(row, "最近检查") || "尚未试跑"];
    })));
  }

  function renderActions() {
    var filter = $("#action-status-filter").value;
    var statuses = Array.from(new Set(DATA.actions.map(function (row) { return field(row, "行动状态"); }).filter(Boolean)));
    options($("#action-status-filter"), statuses.map(function (value) { return { value: value, label: value }; }), "全部状态");
    if (filter) $("#action-status-filter").value = filter;
    var rows = DATA.actions.filter(function (row) { return !filter || field(row, "行动状态") === filter; });
    var host = $("#action-board");
    host.textContent = "";
    if (!rows.length) {
      var empty = node("div", "empty-state");
      empty.appendChild(node("div", "empty-mark", "↗"));
      empty.appendChild(node("strong", "", DATA.actions.length ? "当前筛选下没有跟进事项" : "跟进事项库为空"));
      empty.appendChild(node("p", "", DATA.actions.length ? "调整状态筛选。" : "该表目前为空。"));
      host.appendChild(empty);
      return;
    }
    rows.forEach(function (row) {
      var item = node("article", "action-row");
      var main = node("div", "");
      main.appendChild(node("h3", "action-title", field(row, "行动内容")));
      var event = DATA.observations.find(function (entry) { return field(entry, "事件编号") === field(row, "事件编号"); });
      main.appendChild(node("div", "action-meta", (event ? field(event, "标题") : field(row, "事件编号")) + " · 责任人：" + (field(row, "责任人") || "待确认") + " · 截止：" + (field(row, "截止日期") || "未设定")));
      if (field(row, "结果证据")) main.appendChild(node("div", "muted-small", "结果：" + field(row, "结果证据")));
      item.appendChild(main);
      item.appendChild(pill(field(row, "行动状态") || "待处理", field(row, "行动状态") === "已完成" ? "done" : "pending"));
      host.appendChild(item);
    });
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
    renderActions();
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
    var actionFilter = $("#action-status-filter");
    if (actionFilter) actionFilter.addEventListener("change", renderActions);
  }

  bindEvents();
  var source = window.__SMART_PAGE__ && window.__SMART_PAGE__.database ? readFromWorkbench() : readFromSnapshot();
  source.then(renderAll).catch(function (error) {
    console.error("[public read-only] data load failed", error);
    var banner = $("#error-banner");
    if (banner) {
      banner.textContent = "数据加载失败。请刷新后重试；页面没有用演示数据替代真实数据。";
      banner.style.display = "block";
    }
    ["#source-health", "#verified-count", "#action-health", "#metric-competitors", "#metric-sources", "#metric-pending", "#metric-actions"].forEach(function (selector) {
      var el = $(selector); if (el) el.textContent = "—";
    });
  });
})();
