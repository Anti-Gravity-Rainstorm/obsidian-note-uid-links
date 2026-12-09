# Note UID Links

[简体中文](README.zh-CN.md) · [YAML file rules](docs/yaml-rules.md)

Give Markdown notes and PNG images stable UIDs in Obsidian. Search by name or path and insert a UID link with a readable label.

## Install

1. Download `note-uid-links-0.5.2.zip` from the repository's Releases page.
2. Extract the `note-uid-links` folder into `.obsidian/plugins/` in your vault. For an upgrade, replace `main.js` and `manifest.json` in the existing plugin folder. Keep `data.json` to retain your settings.
3. Reload Obsidian, then enable **Note UID Links** under **Settings → Community plugins**. The plugin follows Obsidian's language setting. Chinese locales use Simplified Chinese. Other locales use English.

The plugin targets desktop Obsidian 1.15.1 or later. UID link resolution and the Backlinks and Graph integration have been checked on Windows with Obsidian 1.15.1. Those integrations depend on Obsidian internals, so behavior may vary across releases.

## Use UID links

- Type `[[` and search by filename or path. Suggestions show the full vault path so you can distinguish files with the same name. Selecting a note inserts `[[UID|Filename]]`. The **Insert UID link** command also opens the picker.
- For PNG images, type `![[` followed by the image name to insert `![[UID]]`. PNG paths in standard Markdown can use `[Name](UID.png)` and `![Name](UID.png)`.
- To assign a UID manually, run **Assign UID to current file** or use **Assign UID to file** from the file menu. Picking a compatible target with a missing UID also assigns it before inserting the link.

Generated identifiers are UUID v4 values encoded as 26 lowercase Base32 characters. Markdown stores the UID in YAML frontmatter under `id`. PNG stores it in a text chunk named `NoteUIDLinks:UID`. The plugin rebuilds its index from the files. Existing compatible IDs remain usable. File moves and renames preserve UID-based references.

## Settings

| Setting | Default |
| --- | --- |
| Automatically assign UIDs to new notes | Off |
| Automatically assign UIDs to new attachments | Off |
| Assign new UIDs to copies made in Obsidian | Off |
| Supported attachment formats → PNG | On |
| Notify me about UID conflicts | On |

Automatic assignment fills missing IDs on newly detected files once the index is ready. It waits about half a second and checks the file again before writing. This includes supported files imported or synced into a running vault.

When copy reassignment is enabled, Obsidian's single-file copy operation gives the copy a new UID and keeps the original UID available for existing links. Conflicts from file manager copies, synchronization, and folder copies appear in the audit. Open **Settings → Note UID Links → UID conflicts → Open UID audit** to see the affected paths and assign a new UID to a confirmed copy.

Use **Advanced file rules** to control automatic assignment and copy reassignment by path and extension. See the [YAML file rules guide](docs/yaml-rules.md) for syntax, precedence, and examples.
