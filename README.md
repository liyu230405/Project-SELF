# Project SELF · 回声群岛

> 我们拥有相同的过去，但不必拥有相同的未来。

## Checkpoint 开发分支

这里有两款独立运行的原型。下方发行版说明对应 Alpha 2。新版以「我想知道，另一个我会把日子过成什么样」为核心。先做一份数字自我档案，从选定的那一天出发。Myself 和另外 2 至 8 位自己生活在同一片群岛，时间跟现实等速前进。可以上门、写信、送礼、邀约，也可以旁观生活片段。你看过的片段不会成为 Myself 的记忆。

安装 Node.js 22 或更高版本，运行 `npm ci --ignore-scripts` 。新版有单独的命令。

| 目的 | 命令 |
| --- | --- |
| 在本机浏览器开发 | `npm run dev:next`，访问 [127.0.0.1:4730](http://127.0.0.1:4730/)，改代码后重启服务 |
| 打包为独立离线文件 | `npm run build:next` 生成 `dist/CHECKPOINT.html` |
| 检查模拟和存档 | `npm run test:next`。两版全测用 `npm test` |
| 在全新浏览器中测试两版 | 两版分别构建后运行 `python3 tools/checkpoint-smoke.py`，需 Python Playwright 和 Chromium |

第一次来可以点「开始捏人」，也可以点「试玩示例」当一回小满。试试把杯子拖到面包店长桌，把书留在家里的窗边。也可以用鼠标或键盘选座。要是今天有点累，另一个我还会去面包店吗？在「生活」里就能试。只有按「记作累时的习惯」，大家才会带着这个例外上岛。

「看看我」能回头改刚才的选择。忙完、读完书和食堂试吃在 56 个可选情境里各占一项，选过的会跳过。餐包留不留给明早是另一个习惯。另有 8 个场景可以对照，不影响出发时的性格。两组都可以跳过。

靠岸后，跟着自己的爱好去做一件东西，或者先看看另一位自己。两件事可以穿插着做。比如有了相纸，喜欢摄影的我能做海雾明信片，爱好天文的我能做袖珍星图。旁观回来，材料和人都留在原处。

登岛后点地面或按 WASD 走路，F 查看身旁事物，G 选目的地，M 看海图，P 旁观，Esc 返回。没有 WebGL 2 时可用平面地图。核心模拟使用本地规则和预写文本，无需联网或模型密钥。

**开发中的存档请定期导出。** 新版存档、草稿、导出的 JSON 均以明文保存，包含私人经历和信件。更换浏览器、设备、文件路径或升级前先备份。Alpha 2 与 Checkpoint 互不导入。出现「可接续进度」时，可以在新副本继续生活，原档保留。其他开发快照建议保留当时的 HTML。详见[不同版本间如何继续生活](docs/studio/EDITIONS.md)。

[创作决定](docs/studio/VISION.md) · [开发记录](docs/studio/LOG.md) · [体验评审](docs/studio/REVIEW.md) · [界面与文案 Skill](.agents/skills/self-ui-review/SKILL.md) · [开场复盘](docs/studio/ONBOARDING-REVIEW.md) · [登岛引导](docs/studio/LANDFALL.md) · [性格试演](docs/studio/SEATS.md)

## 已发布的 Alpha 2

你住在海湾的一侧。对岸住着另一个你。他记得你们小时候想要一间秘密基地。至于书柜后面藏了什么，得等他愿意开门。

[**下载 Alpha 2 电脑版**](https://github.com/liyu230405/Project-SELF/releases/download/v4.0.0-alpha.2/SELF.html) · [玩法与快捷键](docs/PLAY.md) · [开发路线](docs/ROADMAP.md) · [参与开发](CONTRIBUTING.md)

![Alpha 2 示例岛实机。黄昏的房间里，桌边亮着一盏灯，小屿从对岸发来消息。](docs/cabin.jpg)

An offline desktop browser game about alternate lives. Create a checkpoint, follow a different version of yourself, and see what changes when you leave the island alone. The current game is in Simplified Chinese. Download `SELF.html` from [Releases](https://github.com/liyu230405/Project-SELF/releases) and open it locally. No account, API key or model download is required.

## 第一次上岛

把 `SELF.html` 保存到电脑，用 Chrome 或 Edge 打开。游戏的代码、图片和音乐都在这个文件里。建议开启硬件加速。没有 WebGL 2 时使用简化平面视图。

1. 点「先逛示例岛」。傍晚五点半，小屿来信说船头松了。按 `T` 可以暂停时间，暂停时仍能行动。
2. 点来信右上角的定位图标去找他。进屋后，点小屿，把背包里的黄铜铆钉送给他。
3. 也可以把铆钉留给自己。等到第二天上午十点，去码头看看他想出了什么办法。

想试试另一种人生，按 `P` 打开游戏里的手机，选「人生线 → 从起点分岔」。从同一天出发的两个自己还有机会约在面包店见面。

## 当前能玩到什么

**4.0 Alpha 2** 是第一版公开原型。你可以布置房间、寻找暗门、拜访居民、读信、收听电台，也可以在不同人生线间来回。每份存档最多有 8 条线，每条线有一位主要分身。居民的日常由本地规则驱动，对话使用预写内容。

下一阶段希望让玩家以 **Myself** 的身份，与 **N 个自主生活的自己** 共处。角色有各自的记忆、住址和关系，可以渡海相遇。这个版本尚未实现完整的多分身模拟。已复现的就餐拥堵、人物重叠和访谈局限见[路线图](docs/ROADMAP.md)。

## 存档和隐私

建议先用虚构示例体验。个人岛与示例岛分开保存。游戏不会自动把资料上传到 GitHub。浏览器、打开方式和文件路径变化可能让旧档无法直接读取，升级前请从「菜单 → 本机存档 → 导出全部」备份。

**导出的 JSON 含明文访谈、信件、照片和文稿。请勿提交个人存档，也不要将其附在公开 Issue 中。** 读入会替换同类存档的全部人生线。

## 从源码运行

建议使用 Node.js 22 或更高版本。在仓库根目录执行以下命令。

```sh
npm ci --ignore-scripts
npm test
npm run dev
```

打开 [127.0.0.1:4727](http://127.0.0.1:4727/)。开发服务仅监听本机，按 Ctrl+C 退出。修改源码后执行 `npm run build` 并刷新。单独构建也会生成 `dist/SELF.html`。

[代码结构与存档格式](docs/ARCHITECTURE.md) · [MIT 许可](LICENSE) · [依赖与媒体来源](THIRD_PARTY_NOTICES.md)
