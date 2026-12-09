# Note UID Links

[English](README.md) · [YAML 文件规则手册](docs/yaml-rules.zh-CN.md)

为 Obsidian 的 Markdown 笔记和 PNG 图片分配稳定的 UID。按文件名或路径搜索后，即可插入带有可读名称的 UID 链接。

## 安装

1. 从本仓库的 Releases 页面下载 `note-uid-links-0.5.2.zip`。
2. 将压缩包中的 `note-uid-links` 文件夹解压到库内的 `.obsidian/plugins/`。升级时，替换现有插件目录中的 `main.js` 和 `manifest.json`，保留 `data.json` 以沿用设置。
3. 重新加载 Obsidian，在「设置 → 第三方插件」中启用 **Note UID Links**。插件跟随 Obsidian 的语言设置。中文语言环境显示简体中文，其他语言环境显示英文。

插件面向 Obsidian 桌面版 1.15.1 或更高版本。UID 解析、反向链接和关系图谱已在 Windows 上的 Obsidian 1.15.1 验证。这些功能依赖 Obsidian 的内部实现，跨版本表现可能不同。

## 使用 UID 链接

- 输入 `[[` 并搜索文件名或路径。候选项会显示库内完整路径，方便区分同名文件。选择一篇笔记会插入 `[[UID|文件名]]`。也可通过「插入 UID 链接」命令打开候选框。
- 引用 PNG 时，可在 `![[` 后输入图片名，插入 `![[UID]]`。标准 Markdown 链接也可写成 `[图片名](UID.png)` 或 `![图片名](UID.png)`。
- 手动分配时，使用「为当前文件分配 UID」命令，或右键选择「为文件分配 UID」。若在补全候选中选择了缺少 UID 的受支持文件，插件会先分配再插入链接。

新 UID 由 UUID v4 编码为 26 位小写 Base32 字符。Markdown 的 UID 写入 YAML 顶部属性 `id`，PNG 的 UID 写入图片内的 `NoteUIDLinks:UID` 文本块。插件从文件重建索引。兼容的已有 ID 可继续使用，文件改名或移动后仍能通过 UID 引用。

## 设置

| 设置 | 默认值 |
| --- | --- |
| 自动为新创建的笔记分配 UID | 关闭 |
| 自动为新增附件分配 UID | 关闭 |
| 为 Obsidian 内复制的文件自动分配新 UID | 关闭 |
| 支持附件列表 → PNG | 开启 |
| 发现 UID 冲突时通知 | 开启 |

索引就绪后，自动分配会为新发现且缺少 UID 的文件补号，等待约半秒后再次检查并写入。Obsidian 运行期间导入或同步到库的受支持文件也适用。

开启复制换号后，经 Obsidian 单文件复制操作生成的副本会获得新 UID，已有链接继续使用原件的 UID。文件管理器复制、同步导入和整文件夹复制产生的冲突可通过检查面板处理。打开「设置 → Note UID Links → UID 冲突 → 打开 UID 检查」，查看涉及的路径，并给确认是副本的文件分配新 UID。

在「高级文件规则」中可按路径和扩展名设置自动分配、复制换号。语法、优先级和示例见 [YAML 文件规则手册](docs/yaml-rules.zh-CN.md)。
