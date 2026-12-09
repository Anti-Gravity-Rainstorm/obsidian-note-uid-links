# YAML 文件规则手册

[English](yaml-rules.md) · [README](../README.zh-CN.md)

打开「设置 → Note UID Links → 高级文件规则」，粘贴或编辑 YAML，然后点「保存规则」。规则适用于保存后的文件操作。YAML 格式或规则字段有误时，上一次保存的规则继续生效。

## 示例

「模板」目录跳过自动分配和复制换号。「项目」目录内的 Markdown 和 PNG 启用这两项操作。可将路径换成库里的实际目录。

~~~yaml
rules:
  - path: "模板/**"
    assignOnCreate: false
    reassignOnCopy: false

  - path: "项目/**"
    extensions: [md, png]
    assignOnCreate: true
    reassignOnCopy: true
~~~

## 字段

YAML 顶层只有一个 `rules` 键，值为规则列表。每条规则需要 `path`，并且至少写明一种操作。

| 字段 | 用法 |
| --- | --- |
| `path` | 相对库根目录的路径模式，匹配时忽略大小写。用正斜杠分隔目录，建议加引号。复制时匹配副本的落地路径。 |
| `extensions` | 可选扩展名列表。前导点和大小写均不影响匹配，`png` 与 `.PNG` 等效。 |
| `assignOnCreate` | `true` 为 Obsidian 检测到的新增文件补齐缺少的 UID，`false` 跳过这次自动分配。 |
| `reassignOnCopy` | `true` 为 Obsidian 内复制的单文件副本分配新 UID，`false` 跳过副本换号。 |

`*` 匹配同一层中的零个或多个字符，`?` 匹配同一层中的一个字符，`**` 可以跨目录，`**/` 可匹配零级或多级子目录。

## 优先级

1. 文件必须是受支持的类型。附件还要在「支持附件列表」中启用对应格式。目前支持 PNG。
2. 针对每种操作，采用第一条同时匹配路径和扩展名、并写明该操作的规则。路径重叠时，把范围较窄的规则放前面。同一个文件的新增和复制可以匹配到不同规则。
3. 如果没有匹配规则为该文件设置某项操作，就使用主设置页的对应开关。

`assignOnCreate` 只补齐空缺的 UID。文件管理器复制或同步导入的文件按新增文件处理，已有 UID 会保留。UID 重复时可在检查面板中查看。`reassignOnCopy` 适用于 Obsidian 的单文件复制操作。

要移除这些覆盖规则，可保存 `rules: []`，或清空编辑框后点保存。
