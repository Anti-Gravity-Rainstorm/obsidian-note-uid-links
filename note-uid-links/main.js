"use strict";

const {
    EditorSuggest, FuzzySuggestModal, Modal, Notice, Plugin, PluginSettingTab,
    TFile, apiVersion, getFrontMatterInfo, getLanguage, normalizePath, parseLinktext, parseYaml, prepareFuzzySearch,
} = require("obsidian");
const { syntaxTree } = require("@codemirror/language");

const UID = /^[a-z0-9][a-z0-9_-]*$/i;
const UUID_HEX = /^(?:[0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;
const BASE32 = "abcdefghijklmnopqrstuvwxyz234567";
const PNG_SIGNATURE = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const PNG_UID_KEY = new TextEncoder().encode("NoteUIDLinks:UID\0");
const PNG_TEXT_TYPE = 0x74455874; // tEXt
const MAX_RESULTS = 50;
const AUTO_UID_DELAY = 500;
const KEEP_EXISTING_ID = new Error("The note already has an ID.");
const AUTO_UID_DISABLED = new Error("Automatic UID assignment was disabled.");
const RULE_ACTIONS = ["assignOnCreate", "reassignOnCopy"];
const UI_TEXT = {
    rulesRoot: [
        "Use a top-level rules list.",
        "顶层应为 rules 列表。",
    ],
    ruleError: [
        "Rule {number} · {message}",
        "第 {number} 条规则 · {message}",
    ],
    ruleObject: [
        "Each rule must be a YAML mapping.",
        "规则应为 YAML 对象。",
    ],
    ruleField: [
        "Unknown field: {key}.",
        "未知字段 {key}。",
    ],
    rulePath: [
        "Use a path pattern relative to the vault root, with forward slashes.",
        "path 应为从库根目录开始的相对路径模式。请使用正斜杠。",
    ],
    ruleBoolean: [
        "{key} must be true or false.",
        "{key} 必须是 true 或 false。",
    ],
    ruleAction: [
        "Set assignOnCreate or reassignOnCopy.",
        "请指定 assignOnCreate 或 reassignOnCopy。",
    ],
    ruleExtensions: [
        "Use a list of extensions for extensions, such as [md, png].",
        "extensions 应为扩展名列表，例如 [md, png]。",
    ],
    exampleTemplates: [
        "Templates",
        "模板",
    ],
    exampleProjects: [
        "Projects",
        "项目",
    ],
    searchPlaceholder: [
        "Search by filename or full path",
        "按文件名或完整路径搜索",
    ],
    staleSelection: [
        "The editor position has changed. Select the UID link again.",
        "编辑位置已变化，请重新选择 UID 链接。",
    ],
    autoHeading: [
        "Automatic assignment",
        "自动分配",
    ],
    autoNote: [
        "Automatically assign UIDs to new notes",
        "自动为新创建的笔记分配 UID",
    ],
    autoNoteDescription: [
        "Fill in missing IDs on new or newly synced Markdown notes.",
        "为新建或新同步到本地的 Markdown 笔记补充空缺的 id。",
    ],
    autoAttachment: [
        "Automatically assign UIDs to new attachments",
        "自动为新增附件分配 UID",
    ],
    autoAttachmentDescription: [
        "Assign missing UIDs to new attachments in enabled formats.",
        "为新增且未编号的附件分配 UID。只处理下方已开启的格式。",
    ],
    autoCopy: [
        "Assign new UIDs to copies made in Obsidian",
        "为 Obsidian 内复制的文件自动分配新 UID",
    ],
    autoCopyDescription: [
        "Applies to single Markdown files and enabled attachments copied in Obsidian. The original keeps its UID.",
        "适用于通过 Obsidian 复制的单个 Markdown 或已开启格式的附件。原件的 UID 保留。",
    ],
    attachmentFormats: [
        "Supported attachment formats",
        "支持附件列表",
    ],
    attachmentFormatsDescription: [
        "Control which attachment formats can receive UIDs.",
        "按格式允许或停止分配附件 UID。",
    ],
    pngDescription: [
        "Allow automatic and manual assignment and UID changes for copies. Existing PNG UID links remain available when disabled.",
        "允许自动分配、手动分配和副本换号。关闭后仍可引用已编号的 PNG。",
    ],
    conflictHeading: [
        "UID conflicts",
        "UID 冲突",
    ],
    conflictNotify: [
        "Notify me about UID conflicts",
        "发现 UID 冲突时通知",
    ],
    conflictNotifyDescription: [
        "Show an Obsidian notice when a UID is duplicated or matches a filename.",
        "发现重复 UID，或 UID 与文件名冲突时，显示 Obsidian 通知。",
    ],
    conflictReview: [
        "Review and resolve conflicts",
        "查看并处理冲突",
    ],
    conflictReviewDescription: [
        "See the full paths of affected files and assign a new UID to a confirmed copy.",
        "查看相关文件的完整路径，给确认是副本的文件重新编号。",
    ],
    auditOpen: [
        "Open UID audit",
        "打开 UID 检查",
    ],
    rulesHeading: [
        "Advanced file rules",
        "高级文件规则",
    ],
    rulesDescription: [
        "Use YAML to control automatic assignment and copy reassignment by destination path and extension.",
        "用 YAML 按目标路径和扩展名设置自动分配与复制换号。",
    ],
    yamlRules: [
        "YAML file rules",
        "YAML 文件规则",
    ],
    yamlRulesDescription: [
        "For each action, the first matching rule wins. If none applies, use the main settings. Attachment format switches take priority.",
        "从上至下使用第一条匹配对应操作的规则。未匹配时使用主页面的开关。格式开关优先。",
    ],
    saveRules: [
        "Save rules",
        "保存规则",
    ],
    rulesSaved: [
        "Rules saved. They apply to future file operations.",
        "已保存。规则从现在起用于新的文件操作。",
    ],
    rulesNotSaved: [
        "Rules not saved · {detail}",
        "未保存 · {detail}",
    ],
    settingsSaveFailed: [
        "Could not save UID settings.",
        "保存 UID 设置失败",
    ],
    auditTitle: [
        "File UID audit",
        "检查文件 UID",
    ],
    auditSummary: [
        "Files without a UID: {missing}. Files with UID or link issues: {issues}.",
        "未分配 UID 的文件 {missing} 个，含 UID 或链接问题的文件 {issues} 个。",
    ],
    auditGuidance: [
        "Give a new UID only to a confirmed copy. Existing links continue to use the original UID. For a filename conflict, rename the file with the conflicting name.",
        "重复时，请只给确认是副本的文件换号。已有链接仍使用旧 UID。若 UID 与文件名冲突，可重命名撞名的文件。",
    ],
    openFileFailed: [
        "Could not open the file.",
        "无法打开文件",
    ],
    conflictingNames: [
        "Conflicting filenames · {paths}",
        "撞名文件 · {paths}",
    ],
    pathSeparator: [
        ", ",
        "、",
    ],
    reassignCopy: [
        "Assign a new UID to this copy",
        "给此副本分配新 UID",
    ],
    rulesInvalid: [
        "The YAML file rules are invalid. Check Advanced file rules.",
        "YAML 文件规则无效，请在高级文件规则中检查",
    ],
    insertCommand: [
        "Insert UID link",
        "插入 UID 链接",
    ],
    assignCommand: [
        "Assign UID to current file",
        "为当前文件分配 UID",
    ],
    auditCommand: [
        "Audit note UIDs",
        "检查笔记 UID",
    ],
    indexNotReady: [
        "The UID index is still loading.",
        "UID 索引尚未就绪。",
    ],
    markdownOnly: [
        "Insert UID links in regular Markdown text.",
        "请在普通 Markdown 正文中插入 UID 链接。",
    ],
    assignMenu: [
        "Assign UID to file",
        "为文件分配 UID",
    ],
    copyReadFailed: [
        "The file was copied, but its original UID could not be checked.",
        "已复制文件，但无法核对原 UID",
    ],
    copyAssignFailed: [
        "The file was copied, but a new UID could not be assigned.",
        "已复制文件，但无法为副本分配新 UID",
    ],
    pngInvalid: [
        "Invalid PNG structure or UID metadata",
        "PNG 格式损坏或 UID 元数据无效",
    ],
    morePaths: [
        " and more",
        " 等",
    ],
    conflictNotice: [
        "Note UID Links found UID conflicts in {count} group(s) ({paths}). Open the plugin settings and select UID conflicts.",
        "Note UID Links 发现 {count} 组 UID 冲突（{paths}）。请前往插件设置 → UID 冲突查看。",
    ],
    autoAssignFailed: [
        "Could not assign a UID automatically.",
        "无法自动分配 UID",
    ],
    logHint: [
        "{message} See the Obsidian console for details.",
        "{message}。可查看 Obsidian 日志了解详情。",
    ],
    uidAssigned: [
        "UID assigned · {id}",
        "已分配 UID · {id}",
    ],
    uidExists: [
        "Existing UID · {id}",
        "已存在 UID · {id}",
    ],
    invalidExisting: [
        "This file already has an ID. See the UID audit for details.",
        "该文件已有 id。可打开 UID 检查查看。",
    ],
    assignFailed: [
        "Could not assign a UID.",
        "无法分配 UID",
    ],
    linkSeparators: [
        "The filename contains link delimiters",
        "文件名含链接分隔符",
    ],
    missingUid: [
        "Missing ID",
        "缺少 id",
    ],
    invalidUid: [
        "The ID must be a valid YAML string",
        "id 须为可用的 YAML 字符串",
    ],
    duplicateUid: [
        "Duplicate ID",
        "id 重复",
    ],
    filenameConflict: [
        "The ID matches a filename",
        "id 与文件名冲突",
    ],
    nativeConflict: [
        "The ID matches a native link target",
        "id 与原生链接目标冲突",
    ],
    suggestAssign: [
        "Missing ID · select to assign a UID and insert the link",
        "缺少 id · 选择后分配 UID 并插入链接",
    ],
    targetChanged: [
        "The target has changed. Select it again.",
        "目标笔记已变化，请重新选择。",
    ],
    formatDisabled: [
        "UID assignment is disabled for this attachment format.",
        "此附件格式的 UID 分配已关闭。",
    ],
    indexNotSynced: [
        "The UID index has not caught up. Select the target again.",
        "UID 索引尚未同步，请重新选择笔记。",
    ],
    insertPositionChanged: [
        "The UID is ready, but the editor position changed. Insert the link again.",
        "UID 已处理。编辑位置已变化，请重新插入链接。",
    ],
    assignAndInsertFailed: [
        "Could not assign a UID and insert the link.",
        "无法分配 UID 并插入链接",
    ],
};
const useChinese = /^zh(?:[-_]|$)/i.test(getLanguage());

function t(key, values) {
    const [english, chinese] = UI_TEXT[key];
    const message = useChinese ? chinese : english;
    return values ? message.replace(/\{(\w+)\}/g, (_, name) => String(values[name])) : message;
}

const RULE_EXAMPLE = [
    "rules:",
    `  - path: "${t("exampleTemplates")}/**"`,
    "    assignOnCreate: false",
    "    reassignOnCopy: false",
    `  - path: "${t("exampleProjects")}/**"`,
    "    extensions: [md, png]",
    "    assignOnCreate: true",
    "    reassignOnCopy: true",
].join("\n");

function missingUid(value) {
    return value === undefined || value === null || value === "";
}

function invalidLinkLabel(file) {
    return /[\[\]|\\\r\n]/.test(file.basename);
}

function isPng(file) {
    return file instanceof TFile && file.extension.toLowerCase() === "png";
}

function isUidFile(file) {
    return isPng(file) || (file instanceof TFile && file.extension === "md");
}

function compileFileRules(text) {
    if (!text.trim()) return [];
    const config = parseYaml(text);
    if (!config || Object.keys(config).length !== 1 || !Array.isArray(config.rules)) {
        throw new Error(t("rulesRoot"));
    }
    return config.rules.map((rule, index) => {
        const fail = message => { throw new Error(t("ruleError", { number: index + 1, message })); };
        if (!rule || typeof rule !== "object" || Array.isArray(rule)) fail(t("ruleObject"));
        for (const key of Object.keys(rule)) {
            if (key !== "path" && key !== "extensions" && !RULE_ACTIONS.includes(key)) {
                fail(t("ruleField", { key }));
            }
        }
        if (typeof rule.path !== "string" || !rule.path.trim() || /[\\\r\n]/.test(rule.path)
            || rule.path.startsWith("/") || rule.path.split("/").includes("..")) {
            fail(t("rulePath"));
        }
        const actions = Object.create(null);
        for (const key of RULE_ACTIONS) {
            if (!Object.hasOwn(rule, key)) continue;
            if (typeof rule[key] !== "boolean") fail(t("ruleBoolean", { key }));
            actions[key] = rule[key];
        }
        if (!Object.keys(actions).length) fail(t("ruleAction"));
        let extensions;
        if (Object.hasOwn(rule, "extensions")) {
            if (!Array.isArray(rule.extensions) || !rule.extensions.length
                || !rule.extensions.every(ext => typeof ext === "string" && /^\.?[a-z0-9]+$/i.test(ext))) {
                fail(t("ruleExtensions"));
            }
            extensions = new Set(rule.extensions.map(ext => ext.replace(/^\./, "").toLowerCase()));
        }
        const wildcards = { "**/": "(?:[^/]+/)*", "**": ".*", "*": "[^/]*", "?": "[^/]" };
        const pattern = rule.path.normalize("NFC").split(/(\*\*\/|\*\*|\*|\?)/)
            .map(part => Object.hasOwn(wildcards, part) ? wildcards[part]
                : part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("");
        return { path: new RegExp("^" + pattern + "$", "iu"), extensions, actions };
    });
}

function encodeUuid(value) {
    const hex = value.replace(/-/g, "");
    let output = "";
    let buffer = 0;
    let bits = 0;
    for (let index = 0; index < hex.length; index += 2) {
        buffer = (buffer << 8) | Number.parseInt(hex.slice(index, index + 2), 16);
        bits += 8;
        while (bits >= 5) {
            bits -= 5;
            output += BASE32[(buffer >>> bits) & 31];
        }
    }
    if (bits > 0) output += BASE32[(buffer << (5 - bits)) & 31];
    return output;
}

function uidKey(value) {
    if (typeof value !== "string" || value !== value.trim() || !UID.test(value)) return null;
    return UUID_HEX.test(value) ? encodeUuid(value) : value.toLowerCase();
}

function linkUid(linkpath) {
    const png = /\.png$/i.test(linkpath);
    return { key: uidKey(png ? linkpath.slice(0, -4) : linkpath), png };
}

function pngCrc(data) {
    // Only our metadata chunk is hashed. The image data is copied verbatim.
    let crc = 0xffffffff;
    for (const byte of data) {
        crc ^= byte;
        for (let bit = 0; bit < 8; bit++) {
            crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
        }
    }
    return (crc ^ 0xffffffff) >>> 0;
}

function inspectPng(buffer) {
    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);
    if (!PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) {
        throw new Error("Invalid PNG signature.");
    }
    let uidChunk;
    let hasImage = false;
    for (let start = PNG_SIGNATURE.length; start + 12 <= bytes.length;) {
        const length = view.getUint32(start);
        const data = start + 8;
        const end = data + length + 4;
        const type = view.getUint32(start + 4);
        if (length > 0x7fffffff || end > bytes.length) break;
        if (start === PNG_SIGNATURE.length && (type !== 0x49484452 || length !== 13)) break; // IHDR
        if (type === 0x49444154) hasImage = true; // IDAT
        if (type === PNG_TEXT_TYPE && length >= PNG_UID_KEY.length
            && PNG_UID_KEY.every((byte, index) => bytes[data + index] === byte)) {
            if (uidChunk || length !== PNG_UID_KEY.length + 26
                || pngCrc(bytes.subarray(start + 4, end - 4)) !== view.getUint32(end - 4)) {
                throw new Error("Invalid or repeated Note UID Links metadata.");
            }
            const uid = new TextDecoder().decode(bytes.subarray(data + PNG_UID_KEY.length, end - 4));
            if (!/^[a-z2-7]{25}[aeimquy4]$/.test(uid)) throw new Error("Invalid PNG UID.");
            uidChunk = { start, end, uid };
        }
        if (type === 0x49454e44 && hasImage && length === 0 && end === bytes.length) { // IEND
            return { uidChunk, insertAt: start };
        }
        start = end;
    }
    throw new Error("Invalid PNG chunk structure.");
}

function writePngUid(buffer, layout, uid) {
    const text = new TextEncoder().encode(uid);
    const dataLength = PNG_UID_KEY.length + text.length;
    const bytes = new Uint8Array(buffer);
    const start = layout.uidChunk?.start ?? layout.insertAt;
    const end = layout.uidChunk?.end ?? start;
    const output = new Uint8Array(bytes.length - (end - start) + dataLength + 12);
    const view = new DataView(output.buffer);
    output.set(bytes.subarray(0, start));
    view.setUint32(start, dataLength);
    view.setUint32(start + 4, PNG_TEXT_TYPE);
    output.set(PNG_UID_KEY, start + 8);
    output.set(text, start + 8 + PNG_UID_KEY.length);
    const checksum = start + 8 + dataLength;
    view.setUint32(checksum, pngCrc(output.subarray(start + 4, checksum)));
    output.set(bytes.subarray(end), checksum + 4);
    return output.buffer;
}

function addToIndex(index, key, path) {
    let paths = index.get(key);
    if (!paths) index.set(key, paths = new Set());
    paths.add(path);
}

function removeFromIndex(index, key, path) {
    const paths = index.get(key);
    if (paths?.delete(path) && paths.size === 0) index.delete(key);
}

class NoteIndex {
    records = new Map();
    ids = new Map();
    names = new Map();
    sources = new Map();

    update(file, cache, oldPath = file.path, media) {
        const path = file.path;
        let previous = this.remove(oldPath);
        if (oldPath !== path) previous = this.remove(path) ?? previous;
        if (!isUidFile(file)) return previous?.key ?? null;

        const id = media ? media.id : cache ? cache.frontmatter?.id : previous?.id;
        const mediaIssue = media ? media.issue : previous?.mediaIssue;
        const key = uidKey(id);
        const references = new Set(cache ? [] : previous?.references);
        if (cache) {
            for (const entries of [cache.links, cache.embeds, cache.frontmatterLinks]) {
                for (const { link } of entries ?? []) {
                    const { key: ref } = linkUid(parseLinktext(link).path);
                    if (ref) references.add(ref);
                }
            }
        }
        const name = file.basename.toLowerCase();
        this.records.set(path, { file, path, id, key, name, references, mediaIssue });
        if (key) addToIndex(this.ids, key, path);
        addToIndex(this.names, uidKey(name) ?? name, path);
        for (const ref of references) addToIndex(this.sources, ref, path);
        return previous?.key ?? null;
    }

    remove(path) {
        const record = this.records.get(path);
        if (!record) return;
        this.records.delete(path);
        if (record.key) removeFromIndex(this.ids, record.key, path);
        removeFromIndex(this.names, uidKey(record.name) ?? record.name, path);
        for (const ref of record.references) removeFromIndex(this.sources, ref, path);
        return record;
    }

    resolve(id) {
        const { key, png } = linkUid(id);
        const paths = this.ids.get(key);
        if (paths?.size !== 1) return null;
        const file = this.records.get(paths.values().next().value)?.file;
        return !file || (png && !isPng(file)) ? null : file;
    }

    find(query, embedsOnly = false, includeUnassignedPng = true) {
        const term = query.trim().toLowerCase();
        const fuzzy = term ? prepareFuzzySearch(term) : null;
        const matches = [];
        for (const record of this.records.values()) {
            if (embedsOnly && !isPng(record.file)) continue;
            if (!includeUnassignedPng && isPng(record.file) && missingUid(record.id)) continue;
            const { name, path } = record;
            let score = 0;
            if (term) {
                if (name === term) score = 4;
                else if (name.startsWith(term)) score = 3;
                else if (name.includes(term)) score = 2;
                else if (path.toLowerCase().includes(term)) score = 1;
                else if (!fuzzy(path)) continue;
            }
            matches.push({ record, score });
        }
        matches.sort((a, b) => b.score - a.score || a.record.path.localeCompare(b.record.path));
        return matches.slice(0, MAX_RESULTS).map(({ record }) => record);
    }
}

function linkRange(editor, cursor) {
    if (editor.somethingSelected() || editor.listSelections().length !== 1) return null;
    const line = editor.getLine(cursor.line);
    const before = line.slice(0, cursor.ch);
    const startAt = before.lastIndexOf("[[");
    if (startAt < 0 || /[\\[]/.test(before[startAt - 1] ?? "")) return null;
    const embed = before[startAt - 1] === "!";
    if (embed && before[startAt - 2] === "\\") return null;
    const query = before.slice(startAt + 2);
    if (/[\[\]#^|\x60]/.test(query)) return null;

    const after = line.slice(cursor.ch);
    if (!after.startsWith("]]") && /^[^\[\]]+\]\]/.test(after)) return null;
    const closerLength = after.startsWith("]]") ? 2 : after.startsWith("]") ? 1 : 0;
    return {
        start: { line: cursor.line, ch: startAt },
        end: { line: cursor.line, ch: cursor.ch + closerLength },
        query,
        embed,
    };
}

function isProse(editor, start) {
    const cm = editor.cm;
    if (!cm?.state || cm.composing) return false;
    if (cm.dom?.closest(".cm-table-widget")) return false;
    const offset = editor.posToOffset(start);
    const tree = syntaxTree(cm.state);
    const excluded = /(?:codeblock|inline-code|indented-code|frontmatter|comment|math)/i;
    if (excluded.test(tree.resolveInner(offset, 1).name)
        || excluded.test(tree.resolveInner(offset + 1, -1).name)) return false;
    const lineStart = editor.posToOffset({ line: start.line, ch: 0 });
    const lineEnd = lineStart + editor.getLine(start.line).length;
    let table = false;
    if (editor.getLine(start.line).includes("|")) {
        tree.iterate({
            from: lineStart,
            to: lineEnd,
            enter(node) {
                if (/HyperMD-table-row|hmd-table-sep/.test(node.name)) table = true;
            },
        });
    }
    return !table;
}

class UidSuggest extends EditorSuggest {
    constructor(plugin) {
        super(plugin.app);
        this.plugin = plugin;
        this.limit = MAX_RESULTS;
    }

    onTrigger(cursor, editor, file) {
        if (!file || !this.plugin.ready) return null;
        const range = linkRange(editor, cursor);
        if (!range || !isProse(editor, range.start)) return null;
        if (range.embed && !range.query.trim()) return null;
        const items = this.plugin.index.find(range.query, range.embed, this.plugin.settings.enablePngUid);
        if (!items.length) return null;
        this.latestMatch = { query: range.query, items, embed: range.embed };
        return range;
    }

    getSuggestions(context) {
        if (this.latestMatch?.query === context.query) return this.latestMatch.items;
        return this.plugin.index.find(context.query, false, this.plugin.settings.enablePngUid);
    }

    renderSuggestion(record, el) {
        this.plugin.renderCandidate(record, el, this.context?.file?.path ?? "");
    }

    selectSuggestion(record, event) {
        if (event?.isComposing) return;
        const context = this.context;
        this.close();
        if (!context) return;
        const { editor, file, start, end, query } = context;
        const current = linkRange(editor, editor.getCursor());
        if (!file || !current || current.start.line !== start.line || current.start.ch !== start.ch
            || current.end.ch !== end.ch || current.query !== query || !isProse(editor, start)) {
            return;
        }
        if (current.embed !== this.latestMatch?.embed || (current.embed && !isPng(record.file))) return;
        this.plugin.insert(record, editor, file, start, end, current.embed);
    }
}

class UidPicker extends FuzzySuggestModal {
    constructor(plugin, editor, file, range) {
        super(plugin.app);
        this.plugin = plugin;
        this.editor = editor;
        this.file = file;
        this.range = range;
        this.limit = MAX_RESULTS;
        this.expected = editor.getRange(range.start, range.end);
        this.setPlaceholder(t("searchPlaceholder"));
    }

    getItems() {
        return [...this.plugin.index.records.values()].filter(record => {
            if (isPng(record.file)) return this.plugin.settings.enablePngUid || !missingUid(record.id);
            return !this.range.embed;
        });
    }

    getItemText(record) {
        return record.path;
    }

    renderSuggestion(match, el) {
        this.plugin.renderCandidate(match.item, el, this.file.path);
    }

    onChooseItem(record) {
        const { start, end } = this.range;
        if (this.app.workspace.activeEditor?.editor !== this.editor
            || this.app.workspace.activeEditor?.file !== this.file
            || this.editor.getRange(start, end) !== this.expected) {
            new Notice(t("staleSelection"));
            return;
        }
        this.plugin.insert(record, this.editor, this.file, start, end, this.range.embed);
    }
}

class UidSettings extends PluginSettingTab {
    constructor(plugin) {
        super(plugin.app, plugin);
        this.plugin = plugin;
    }

    getSettingDefinitions() {
        return [
            {
                type: "group", heading: t("autoHeading"),
                items: [
                    this.toggle("autoAssignUid", t("autoNote"),
                        t("autoNoteDescription")),
                    this.toggle("autoAssignAttachmentUid", t("autoAttachment"),
                        t("autoAttachmentDescription")),
                    this.toggle("reassignOnCopy", t("autoCopy"),
                        t("autoCopyDescription")),
                ],
            },
            {
                type: "page", id: "attachment-formats", name: t("attachmentFormats"),
                desc: t("attachmentFormatsDescription"),
                items: [
                    this.toggle("enablePngUid", "PNG (.png)",
                        t("pngDescription")),
                ],
            },
            {
                type: "group", heading: t("conflictHeading"),
                items: [
                    this.toggle("notifyUidConflicts", t("conflictNotify"),
                        t("conflictNotifyDescription")),
                    {
                        name: t("conflictReview"),
                        desc: t("conflictReviewDescription"),
                        render: setting => setting.addButton(button => button
                            .setButtonText(t("auditOpen"))
                            .onClick(() => this.plugin.openAudit())),
                    },
                ],
            },
            {
                type: "page", id: "file-rules", name: t("rulesHeading"),
                desc: t("rulesDescription"),
                items: [this.fileRulesEditor()],
            },
        ];
    }

    fileRulesEditor() {
        return {
            name: t("yamlRules"),
            desc: t("yamlRulesDescription"),
            render: setting => {
                const status = setting.descEl.createDiv({ attr: { role: "status" } });
                let input;
                setting.addTextArea(editor => {
                    input = editor;
                    editor.setPlaceholder(RULE_EXAMPLE).setValue(this.plugin.settings.fileRulesYaml);
                    editor.inputEl.rows = 12;
                    editor.inputEl.cols = 34;
                    editor.inputEl.spellcheck = false;
                    editor.inputEl.setAttribute("aria-label", t("yamlRules"));
                });
                setting.addButton(button => button.setButtonText(t("saveRules")).onClick(async () => {
                    button.setDisabled(true);
                    try {
                        await this.plugin.saveSetting("fileRulesYaml", input.getValue());
                        status.setText(t("rulesSaved"));
                    } catch (error) {
                        status.setText(t("rulesNotSaved", { detail: error.message }));
                    } finally {
                        button.setDisabled(false);
                    }
                }));
            },
        };
    }

    toggle(key, name, desc) {
        return {
            name,
            desc,
            render: setting => setting.addToggle(toggle => toggle
                .setValue(this.plugin.settings[key])
                .onChange(async enabled => {
                    try {
                        await this.plugin.saveSetting(key, enabled);
                    } catch (error) {
                        toggle.setValue(this.plugin.settings[key]);
                        this.plugin.reportUidError(error, t("settingsSaveFailed"));
                    }
                })),
        };
    }
}

class UidAudit extends Modal {
    constructor(plugin) {
        super(plugin.app);
        this.plugin = plugin;
    }

    onOpen() {
        this.setTitle(t("auditTitle"));
        this.renderReport();
        this.resolveEvent = this.app.metadataCache.on("resolved", () => this.renderReport());
    }

    onClose() {
        if (this.resolveEvent) this.app.metadataCache.offref(this.resolveEvent);
        this.resolveEvent = null;
        this.contentEl.empty();
    }

    renderReport() {
        this.contentEl.empty();
        let missing = 0;
        const issues = [];
        for (const record of this.plugin.index.records.values()) {
            if (missingUid(record.id) && !record.mediaIssue) {
                missing++;
                continue;
            }
            const issue = this.plugin.candidateIssue(record, record.path);
            if (issue) issues.push({ record, issue });
        }
        this.contentEl.createEl("p", {
            text: t("auditSummary", { missing, issues: issues.length }),
        });
        if (!issues.length) return;
        this.contentEl.createEl("p", {
            text: t("auditGuidance"),
        });
        const list = this.contentEl.createEl("ul");
        for (const { record, issue } of issues.sort((a, b) => a.record.path.localeCompare(b.record.path))) {
            const row = list.createEl("li");
            const link = row.createEl("a", { text: record.path, href: "#" });
            link.addEventListener("click", event => {
                event.preventDefault();
                this.close();
                void this.app.workspace.getLeaf(false).openFile(record.file).catch(error =>
                    this.plugin.reportUidError(error, t("openFileFailed")));
            });
            row.createSpan({ text: " · " + issue + (typeof record.id === "string" ? " · " + record.id : "") });
            const nameConflicts = [...(this.plugin.index.names.get(record.key) ?? [])]
                .filter(path => path !== record.path);
            if (nameConflicts.length) row.createDiv({ text: t("conflictingNames", { paths: nameConflicts.join(t("pathSeparator")) }) });
            if (this.plugin.canAssignUid(record.file) && this.plugin.index.ids.get(record.key)?.size > 1) {
                const button = row.createEl("button", { text: t("reassignCopy") });
                button.disabled = !!this.repairing;
                button.addEventListener("click", () => {
                    if (this.repairing) return;
                    this.repairing = true;
                    this.renderReport();
                    void this.plugin.assignUidWithNotice(record.file, record.id).finally(() => {
                        this.repairing = false;
                        if (this.resolveEvent) this.renderReport();
                    });
                });
            }
        }
    }
}

module.exports = class NoteUidLinks extends Plugin {
    index = new NoteIndex();
    pending = new Set();
    uidWrites = new Map();
    reservedIds = new Set();
    autoUidTimers = new Map();
    mediaReads = new Map();
    copyPaths = new Set();
    fileRules = [];
    notifiedConflicts = new Map();
    settingsWrite = Promise.resolve();
    ready = false;
    refreshTimer = null;

    async onload() {
        const stored = await this.loadData();
        this.settings = {
            autoAssignUid: stored?.autoAssignUid === true,
            autoAssignAttachmentUid: stored?.autoAssignAttachmentUid === true,
            enablePngUid: stored?.enablePngUid !== false,
            notifyUidConflicts: stored?.notifyUidConflicts !== false,
            reassignOnCopy: stored?.reassignOnCopy === true,
            fileRulesYaml: typeof stored?.fileRulesYaml === "string" ? stored.fileRulesYaml : "",
        };
        try {
            this.fileRules = compileFileRules(this.settings.fileRulesYaml);
        } catch (error) {
            this.reportUidError(error, t("rulesInvalid"));
        }
        const { metadataCache: cache, vault, workspace } = this.app;
        this.installResolver(cache);
        this.installCopyHandler(vault);
        this.registerEvent(cache.on("changed", (file, _text, data) => {
            if (file.extension !== "md") return;
            this.update(file, data);
            if (this.autoUidTimers.has(file)) this.scheduleAutoUid(file);
        }));
        this.registerEvent(vault.on("create", (file) => {
            if (isPng(file)) {
                if (this.mediaStarted) void this.scanPng(file);
                this.scheduleAutoUid(file);
                return;
            }
            if (!(file instanceof TFile) || file.extension !== "md") return;
            this.update(file, cache.getFileCache(file));
            this.scheduleAutoUid(file);
        }));
        this.registerEvent(vault.on("delete", (file) => {
            this.remove(file.path);
            if (!(file instanceof TFile)) {
                for (const path of this.index.records.keys()) {
                    if (path.startsWith(file.path + "/")) this.remove(path);
                }
            }
            this.clearAutoUidTimer(file);
            this.mediaReads.delete(file);
        }));
        this.registerEvent(vault.on("modify", (file) => {
            if (isPng(file) && this.mediaStarted) {
                void this.scanPng(file);
                if (this.autoUidTimers.has(file)) this.scheduleAutoUid(file);
            }
        }));
        this.registerEvent(vault.on("rename", (file, oldPath) => {
            if (file instanceof TFile) {
                if (isPng(file)) {
                    if (/\.png$/i.test(oldPath)) this.update(file, undefined, oldPath);
                    else this.remove(oldPath);
                    if (this.mediaStarted) void this.scanPng(file);
                } else if (file.extension === "md" && /\.md$/i.test(oldPath)) {
                    this.update(file, cache.getFileCache(file), oldPath);
                } else {
                    this.remove(oldPath);
                    if (file.extension === "md") this.update(file, cache.getFileCache(file));
                }
                return;
            }
            for (const oldNotePath of [...this.index.records.keys()]) {
                if (!oldNotePath.startsWith(oldPath + "/")) continue;
                const newNotePath = file.path + oldNotePath.slice(oldPath.length);
                const note = vault.getFileByPath(newNotePath);
                if (note) {
                    this.update(note, isPng(note) ? undefined : cache.getFileCache(note), oldNotePath);
                    if (isPng(note) && this.mediaStarted) void this.scanPng(note);
                }
                else this.remove(oldNotePath);
            }
            this.syncNotes();
        }));
        workspace.onLayoutReady(async () => {
            if (!this.originalResolver) return;
            this.syncNotes();
            this.mediaStarted = true;
            for (const file of vault.getFiles()) {
                if (!this.originalResolver) return;
                if (isPng(file)) await this.scanPng(file);
            }
            if (!this.originalResolver) return;
            this.ready = true;
            this.scheduleRefresh(this.index.ids.keys());
        });

        const suggest = new UidSuggest(this);
        this.registerEditorSuggest(suggest);
        const list = workspace.editorSuggest?.suggests;
        if (/^1\.15\./.test(apiVersion) && Array.isArray(list) && list.includes(suggest)) {
            // Obsidian tries suggestions in order; unregistering removes this instance.
            list.splice(list.indexOf(suggest), 1);
            list.unshift(suggest);
        }
        this.addCommand({
            id: "insert-uid-link",
            name: t("insertCommand"),
            editorCallback: (editor, view) => {
                if (!view.file || !this.ready) {
                    new Notice(t("indexNotReady"));
                    return;
                }
                if (editor.listSelections().length !== 1) return;
                const range = linkRange(editor, editor.getCursor()) ?? {
                    start: editor.getCursor("from"), end: editor.getCursor("to"), query: "",
                };
                if (!isProse(editor, range.start)) {
                    new Notice(t("markdownOnly"));
                    return;
                }
                const picker = new UidPicker(this, editor, view.file, range);
                picker.open();
                picker.inputEl.value = range.query;
                const InputEvent = picker.inputEl.ownerDocument.defaultView.Event;
                picker.inputEl.dispatchEvent(new InputEvent("input", { bubbles: true }));
            },
        });
        this.addCommand({
            id: "assign-note-uid",
            name: t("assignCommand"),
            checkCallback: checking => {
                const file = workspace.getActiveFile();
                if (!this.ready || !this.canAssignUid(file)) return false;
                if (!checking) void this.assignUidWithNotice(file);
                return true;
            },
        });
        this.addCommand({
            id: "audit-note-uids",
            name: t("auditCommand"),
            checkCallback: checking => {
                if (!this.ready) return false;
                if (!checking) this.openAudit();
                return true;
            },
        });
        this.registerEvent(workspace.on("file-menu", (menu, file) => {
            if (!this.ready || !this.canAssignUid(file)) return;
            menu.addItem(item => item
                .setTitle(t("assignMenu"))
                .setIcon("fingerprint")
                .onClick(() => void this.assignUidWithNotice(file)));
        }));
        this.addSettingTab(new UidSettings(this));
    }

    saveSetting(key, value) {
        const write = this.settingsWrite.then(async () => {
            const next = { ...this.settings, [key]: value };
            const rules = key === "fileRulesYaml" ? compileFileRules(value) : this.fileRules;
            await this.saveData(next);
            this.settings = next;
            this.fileRules = rules;
            for (const file of this.autoUidTimers.keys()) {
                if (!this.canAutoAssignUid(file)) this.clearAutoUidTimer(file);
            }
            if (key === "notifyUidConflicts") {
                if (value) this.scheduleRefresh(this.index.ids.keys());
                else this.notifiedConflicts.clear();
            }
        });
        this.settingsWrite = write.catch(() => {});
        return write;
    }

    openAudit() {
        if (!this.ready) {
            new Notice(t("indexNotReady"));
            return;
        }
        this.audit ??= new UidAudit(this);
        this.audit.open();
    }

    installResolver(cache) {
        const original = cache.getFirstLinkpathDest;
        if (typeof original !== "function") return;
        const ownDescriptor = Object.getOwnPropertyDescriptor(cache, "getFirstLinkpathDest");
        const plugin = this;
        function resolve(linkpath, sourcePath) {
            const native = original.call(this, linkpath, sourcePath);
            return native ?? (plugin.ready ? plugin.index.resolve(linkpath) : null);
        }
        cache.getFirstLinkpathDest = resolve;
        this.originalResolver = original;
        this.restoreResolver = () => {
            this.originalResolver = null;
            if (cache.getFirstLinkpathDest !== resolve) return;
            if (ownDescriptor) Object.defineProperty(cache, "getFirstLinkpathDest", ownDescriptor);
            else delete cache.getFirstLinkpathDest;
        };
    }

    installCopyHandler(vault) {
        const original = vault.copy;
        if (typeof original !== "function") return;
        const descriptor = Object.getOwnPropertyDescriptor(vault, "copy");
        const plugin = this;
        async function copy(file, newPath) {
            const path = normalizePath(newPath);
            if (!plugin.canAutoAssignUid(file, "reassignOnCopy", path)
                || plugin.copyPaths.has(path) || vault.getAbstractFileByPath(path)) {
                return original.call(this, file, newPath);
            }
            plugin.copyPaths.add(path);
            let copiedUid;
            let result;
            try {
                try {
                    copiedUid = await plugin.readUidForCopy(file);
                } catch (error) {
                    result = await original.call(this, file, newPath);
                    if (plugin.ready) plugin.reportUidError(error, t("copyReadFailed"));
                    return result;
                }
                result = await original.call(this, file, newPath);
                if (result === file || result?.path !== path || result.extension !== file.extension
                    || !plugin.canAutoAssignUid(result, "reassignOnCopy")) return result;
                try {
                    await plugin.ensureUid(result, { automatic: "reassignOnCopy", copiedUid });
                } catch (error) {
                    if (error !== AUTO_UID_DISABLED) plugin.reportUidError(error, t("copyAssignFailed"));
                }
                return result;
            } finally {
                plugin.copyPaths.delete(path);
                plugin.scheduleRefresh([
                    uidKey(copiedUid), uidKey(result?.basename), plugin.index.records.get(path)?.key,
                ]);
            }
        }
        vault.copy = copy;
        this.register(() => {
            if (vault.copy !== copy) return;
            if (descriptor) Object.defineProperty(vault, "copy", descriptor);
            else delete vault.copy;
        });
    }

    async readUidForCopy(file) {
        const { vault } = this.app;
        if (isPng(file)) return inspectPng(await vault.readBinary(file)).uidChunk?.uid;
        const info = getFrontMatterInfo(await vault.read(file));
        return info.exists ? parseYaml(info.frontmatter)?.id : undefined;
    }

    syncNotes() {
        const { metadataCache: cache, vault } = this.app;
        const files = vault.getMarkdownFiles();
        const paths = new Set(files.map(file => file.path));
        for (const [oldPath, record] of this.index.records) {
            if (!isPng(record.file) && !paths.has(oldPath)) this.remove(oldPath);
        }
        for (const file of files) this.update(file, cache.getFileCache(file));
    }

    async scanPng(file) {
        const path = file.path;
        const token = {};
        const { vault } = this.app;
        this.mediaReads.set(file, token);
        let result;
        try {
            const { uidChunk } = inspectPng(await vault.readBinary(file));
            result = { id: uidChunk?.uid };
        } catch {
            result = { issue: t("pngInvalid") };
        }
        if (this.mediaReads.get(file) !== token) return;
        this.mediaReads.delete(file);
        if (this.originalResolver && vault.getFileByPath(path) === file) {
            this.update(file, undefined, path, result);
        }
    }

    update(file, data, oldPath = file.path, media) {
        const previous = this.index.records.get(oldPath);
        const oldKey = this.index.update(file, data, oldPath, media);
        const record = this.index.records.get(file.path);
        const newKey = record?.key ?? null;
        if (newKey) this.reservedIds.delete(newKey);
        if (oldKey !== newKey || oldPath !== file.path) this.scheduleRefresh([oldKey, newKey]);
        if (oldPath !== file.path && record) {
            this.scheduleRefresh([...record.references].filter(key => this.index.ids.has(key)));
        }
        if (previous?.name !== record?.name) {
            const names = [uidKey(previous?.name), uidKey(record?.name)].filter(name => this.index.ids.has(name));
            this.scheduleRefresh(names);
        }
    }

    remove(path) {
        const record = this.index.remove(path);
        if (record) {
            const nameKey = uidKey(record.name);
            this.scheduleRefresh([record.key, this.index.ids.has(nameKey) ? nameKey : null]);
        }
    }

    scheduleRefresh(keys) {
        if (!this.ready) return;
        for (const key of keys) if (key) this.pending.add(key);
        if (!this.pending.size || this.refreshTimer !== null) return;
        this.refreshTimer = setTimeout(() => {
            this.refreshTimer = null;
            const keys = this.pending;
            this.pending = new Set();
            this.notifyConflicts(keys);
            this.refreshLinks(keys);
            if (this.audit?.resolveEvent) this.audit.renderReport();
        }, 80);
    }

    notifyConflicts(keys) {
        if (!this.settings.notifyUidConflicts) return;
        const newConflicts = [];
        for (const key of keys) {
            const paths = new Set([...(this.index.ids.get(key) ?? [])].filter(path => !this.copyPaths.has(path)));
            const names = this.index.names.get(key);
            const duplicate = paths.size > 1;
            const filename = paths.size > 0 && [...(names ?? [])].some(path =>
                !paths.has(path) && !this.copyPaths.has(path));
            if (!duplicate && !filename) {
                this.notifiedConflicts.delete(key);
                continue;
            }
            const previous = this.notifiedConflicts.get(key);
            this.notifiedConflicts.set(key, { duplicate, filename });
            if ((duplicate && !previous?.duplicate) || (filename && !previous?.filename)) {
                newConflicts.push(paths.values().next().value);
            }
        }
        if (newConflicts.length) {
            const paths = newConflicts.slice(0, 2).join(t("pathSeparator"))
                + (newConflicts.length > 2 ? t("morePaths") : "");
            const message = document.createDocumentFragment();
            message.append(t("conflictNotice", { count: newConflicts.length, paths }));
            new Notice(message, 10000);
        }
    }

    refreshLinks(keys) {
        const { metadataCache: cache, vault } = this.app;
        if (!/^1\.15\./.test(apiVersion) || typeof cache.queueFileForLinkResolution !== "function") return;
        const paths = new Set();
        for (const key of keys) {
            for (const path of this.index.sources.get(key) ?? []) paths.add(path);
        }
        for (const path of paths) {
            const file = vault.getFileByPath(path);
            if (file) cache.queueFileForLinkResolution(file);
        }
    }

    clearAutoUidTimer(file) {
        const timer = this.autoUidTimers.get(file);
        if (timer !== undefined) clearTimeout(timer);
        this.autoUidTimers.delete(file);
    }

    clearAutoUidTimers() {
        for (const file of this.autoUidTimers.keys()) this.clearAutoUidTimer(file);
    }

    canAssignUid(file) {
        return isUidFile(file) && (!isPng(file) || this.settings.enablePngUid);
    }

    canAutoAssignUid(file, action = "assignOnCreate", path = file?.path) {
        if (!this.ready || !this.canAssignUid(file)) return false;
        const extension = file.extension.toLowerCase();
        const rule = this.fileRules.find(rule => Object.hasOwn(rule.actions, action)
            && (!rule.extensions || rule.extensions.has(extension)) && rule.path.test(path));
        if (rule) return rule.actions[action];
        if (action === "reassignOnCopy") return this.settings.reassignOnCopy;
        return isPng(file) ? this.settings.autoAssignAttachmentUid : this.settings.autoAssignUid;
    }

    scheduleAutoUid(file) {
        this.clearAutoUidTimer(file);
        if (this.copyPaths.has(file.path) || !this.canAutoAssignUid(file)
            || !missingUid(this.index.records.get(file.path)?.id)) return;
        const timer = setTimeout(() => {
            this.autoUidTimers.delete(file);
            if (!this.canAutoAssignUid(file) || !missingUid(this.index.records.get(file.path)?.id)) return;
            void this.ensureUid(file, { automatic: "assignOnCreate" }).catch(error => {
                if (error !== AUTO_UID_DISABLED) this.reportUidError(error, t("autoAssignFailed"));
            });
        }, AUTO_UID_DELAY);
        this.autoUidTimers.set(file, timer);
    }

    reportUidError(error, message) {
        console.error("Note UID Links:", error);
        new Notice(t("logHint", { message }));
    }

    async assignUidWithNotice(file, duplicateId) {
        try {
            const { id, created } = await this.ensureUid(file, { duplicateId });
            if (created) new Notice(t("uidAssigned", { id }));
            else if (uidKey(id)) new Notice(t("uidExists", { id }));
            else new Notice(t("invalidExisting"));
        } catch (error) {
            this.reportUidError(error, t("assignFailed"));
        }
    }

    ensureUid(file, options = {}) {
        const pending = this.uidWrites.get(file);
        if (pending) {
            if (options.duplicateId === undefined && options.automatic !== "reassignOnCopy") return pending;
            return pending.then(() => this.ensureUid(file, options));
        }
        const write = (isPng(file) ? this.assignPngUid(file, options) : this.writeUid(file, options))
            .finally(() => this.uidWrites.delete(file));
        this.uidWrites.set(file, write);
        return write;
    }

    shouldWriteUid(file, current, { duplicateId, automatic, copiedUid }) {
        if (automatic && !this.canAutoAssignUid(file, automatic)) throw AUTO_UID_DISABLED;
        if (!this.canAssignUid(file)) throw new Error("UID assignment is disabled for this format.");
        if (duplicateId !== undefined) {
            const paths = this.index.ids.get(uidKey(duplicateId));
            if (current !== duplicateId || !paths?.has(file.path) || paths.size < 2) {
                throw new Error("The file no longer has the selected duplicate UID.");
            }
            return true;
        }
        return missingUid(current) || (automatic === "reassignOnCopy" && !!uidKey(copiedUid) && current === copiedUid);
    }

    generateUid() {
        for (let attempt = 0; attempt < 12; attempt++) {
            const candidate = encodeUuid(globalThis.crypto.randomUUID());
            if (this.index.ids.has(candidate) || this.index.names.has(candidate)
                || this.index.sources.has(candidate) || this.reservedIds.has(candidate)) continue;
            this.reservedIds.add(candidate);
            return candidate;
        }
        throw new Error("Could not generate a unique UID.");
    }

    async assignPngUid(file, options) {
        const { vault } = this.app;
        const path = file.path;
        const { mtime, size } = file.stat;
        if (!this.ready || vault.getFileByPath(path) !== file) throw new Error("The PNG is no longer available.");
        const bytes = await vault.readBinary(file);
        const layout = inspectPng(bytes);
        const current = layout.uidChunk?.uid;
        if (!this.shouldWriteUid(file, current, options)) {
            if (this.index.records.get(path)?.id !== current) {
                await this.scanPng(file);
                await this.waitForUid(file, current);
            }
            return { id: current, created: false };
        }
        if (!this.ready || file.stat.mtime !== mtime || file.stat.size !== size
            || file.path !== path || vault.getFileByPath(path) !== file) {
            throw new Error("The PNG changed while assigning a UID.");
        }
        const id = this.generateUid();
        let saved = false;
        try {
            await vault.modifyBinary(file, writePngUid(bytes, layout, id));
            saved = true;
            await this.scanPng(file);
            await this.waitForUid(file, id);
            return { id, created: true };
        } finally {
            if (!saved) this.reservedIds.delete(id);
        }
    }

    async writeUid(file, options) {
        const { vault, fileManager, workspace } = this.app;
        if (!this.ready || file.extension !== "md" || vault.getFileByPath(file.path) !== file) {
            throw new Error("The note is no longer available.");
        }
        const cachedId = this.index.records.get(file.path)?.id;
        if (options.duplicateId === undefined && options.automatic !== "reassignOnCopy"
            && !missingUid(cachedId)) return { id: cachedId, created: false };
        for (const { view } of workspace.getLeavesOfType("markdown")) {
            if (view.file === file && typeof view.save === "function") await view.save();
        }

        let id;
        let reserved;
        let saved = false;
        try {
            try {
                await fileManager.processFrontMatter(file, frontmatter => {
                    if (!this.ready || vault.getFileByPath(file.path) !== file) {
                        throw new Error("The note is no longer available.");
                    }
                    if (Array.isArray(frontmatter)) throw new Error("Frontmatter must be a YAML mapping.");
                    id = frontmatter.id;
                    if (!this.shouldWriteUid(file, id, options)) throw KEEP_EXISTING_ID;
                    reserved = this.generateUid();
                    id = reserved;
                    frontmatter.id = id;
                });
                saved = true;
            } catch (error) {
                if (error !== KEEP_EXISTING_ID) throw error;
            }
            if (uidKey(id)) await this.waitForUid(file, id);
            return { id, created: !!reserved };
        } finally {
            if (reserved && !saved) this.reservedIds.delete(reserved);
        }
    }

    async waitForUid(file, id) {
        for (let attempt = 0; attempt < 40; attempt++) {
            if (!this.ready || this.index.records.get(file.path)?.id === id) return;
            await new Promise(resolve => setTimeout(resolve, 50));
        }
    }

    candidateIssue(record, sourcePath) {
        const { file, id, key, path } = record;
        if (record.mediaIssue) return record.mediaIssue;
        if (invalidLinkLabel(file)) return t("linkSeparators");
        if (missingUid(id)) return t("missingUid");
        if (!key) return t("invalidUid");
        if (this.index.ids.get(key)?.size !== 1) return t("duplicateUid");
        const names = this.index.names.get(key);
        if (names && (names.size > 1 || !names.has(path))) return t("filenameConflict");
        const native = this.originalResolver?.call(this.app.metadataCache, UUID_HEX.test(id) ? key : id, sourcePath);
        if (native && native !== file) return t("nativeConflict");
        return "";
    }

    renderCandidate(record, el, sourcePath) {
        el.addClass("mod-complex");
        const body = el.createDiv("suggestion-content");
        body.createDiv({ cls: "suggestion-title", text: record.file.basename });
        body.createDiv({ cls: "suggestion-note", text: record.path });
        if (missingUid(record.id) && !record.mediaIssue && !invalidLinkLabel(record.file)) {
            body.createDiv({ cls: "suggestion-note", text: t("suggestAssign") });
            return;
        }
        const issue = this.candidateIssue(record, sourcePath);
        if (issue) body.createDiv({ cls: "suggestion-note", text: issue });
    }

    insert(record, editor, sourceFile, start, end, embed = false) {
        const file = this.app.vault.getFileByPath(record.path);
        const current = this.index.records.get(record.path);
        if (!this.ready || file !== record.file || !current
            || (current.id !== record.id && !missingUid(record.id))) {
            new Notice(t("targetChanged"));
            return;
        }
        if (missingUid(current.id) && !current.mediaIssue && !invalidLinkLabel(current.file)) {
            if (!this.canAssignUid(file)) {
                new Notice(t("formatDisabled"));
                return;
            }
            void this.assignAndInsert(file, editor, sourceFile, start, end, embed);
            return;
        }
        const issue = this.candidateIssue(current, sourceFile.path);
        if (issue) {
            new Notice(issue);
            return;
        }
        this.applyUidLink(current, editor, start, end, embed);
    }

    async assignAndInsert(file, editor, sourceFile, start, end, embed) {
        const expected = editor.getRange(start, end);
        const expectedLine = editor.getLine(start.line);
        const selection = JSON.stringify(editor.listSelections());
        try {
            const { id } = await this.ensureUid(file);
            if (!this.ready) return;
            const current = this.index.records.get(file.path);
            const active = this.app.workspace.activeEditor;
            if (!current || current.file !== file || current.id !== id) {
                new Notice(t("indexNotSynced"));
                return;
            }
            if (active?.editor !== editor || active.file !== sourceFile
                || JSON.stringify(editor.listSelections()) !== selection
                || editor.getLine(start.line) !== expectedLine
                || editor.getRange(start, end) !== expected
                || !isProse(editor, start)) {
                new Notice(t("insertPositionChanged"));
                return;
            }
            const issue = this.candidateIssue(current, sourceFile.path);
            if (issue) new Notice(issue);
            else this.applyUidLink(current, editor, start, end, embed);
        } catch (error) {
            this.reportUidError(error, t("assignAndInsertFailed"));
        }
    }

    applyUidLink(record, editor, start, end, embed) {
        const id = UUID_HEX.test(record.id) ? record.key : record.id;
        const text = embed ? "[[" + id + "]]" : "[[" + id + "|" + record.file.basename + "]]";
        editor.transaction({
            changes: [{ from: start, to: end, text }],
            selection: { from: { line: start.line, ch: start.ch + text.length } },
        });
    }

    onunload() {
        this.ready = false;
        this.mediaStarted = false;
        this.mediaReads.clear();
        this.audit?.close();
        this.clearAutoUidTimers();
        if (this.refreshTimer !== null) clearTimeout(this.refreshTimer);
        this.restoreResolver?.();
        this.refreshLinks(new Set([...this.pending, ...this.index.ids.keys()]));
    }
};
