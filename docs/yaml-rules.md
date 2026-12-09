# YAML file rules

[简体中文](yaml-rules.zh-CN.md) · [README](../README.md)

Open **Settings → Note UID Links → Advanced file rules**, paste or edit YAML, then select **Save rules**. Changes apply to future file operations. Invalid YAML or invalid rule fields leave the last saved rules in effect.

## Example

Exclude `Templates/` from automatic assignment and copy reassignment. Enable both for Markdown and PNG under `Projects/`. Replace these paths with ones from your vault.

~~~yaml
rules:
  - path: "Templates/**"
    assignOnCreate: false
    reassignOnCopy: false

  - path: "Projects/**"
    extensions: [md, png]
    assignOnCreate: true
    reassignOnCopy: true
~~~

## Fields

The document has one top-level key, `rules`, which contains a list of rules. Each rule needs `path` and at least one of the two actions.

| Field | Behavior |
| --- | --- |
| `path` | A case-insensitive pattern relative to the vault root. Use forward slashes and quote the pattern. For copies, match the destination path. |
| `extensions` | An optional list of extensions. The leading dot and letter case are ignored, so `png` and `.PNG` are equivalent. |
| `assignOnCreate` | `true` fills in a missing UID when Obsidian detects a new file. `false` skips this automatic assignment. |
| `reassignOnCopy` | `true` gives a single-file copy made through Obsidian a new UID. `false` skips copy reassignment. |

`*` matches zero or more characters within one path segment. `?` matches one character within a segment. `**` can span directories. `**/` matches zero or more directories.

## Precedence

1. The file must be supported. For attachments, the relevant format must be enabled under **Supported attachment formats**. PNG is the supported attachment format.
2. For each action, take the first rule that matches the path and extension and specifies that action. Put narrower rules first when paths overlap. The same file can match different rules for creation and copying.
3. If no rule specifies an action for that file, use the corresponding main settings toggle.

`assignOnCreate` fills blank UIDs only. A file copied through Explorer or synced into the vault is handled as a new file, so any existing UID carried with it is preserved. If that UID duplicates another file, the conflict appears in the audit. The `reassignOnCopy` action is for Obsidian's single-file copy operation.

To remove the overrides, save `rules: []` or clear the editor and save.
