# Wisp 综合版 RC1 · 首个 Release 说明

面向网页、桌宠及原生引擎的可编辑像素猫候选版。离线试玩包含呼吸、舔爪、小跳、闭眼趴睡、16 向视线和独立粒子。源码附带离散过渡图集、示例与验收记录。已测试 Chromium 桌面与模拟触屏；实体移动设备及原生引擎尚待验证。

## 版本附件

| 文件 | 用途 |
| --- | --- |
| Wisp-Combined-RC1.html | 下载后直接打开的单文件试玩 |
| Wisp-Combined-RC1-Source.zip | 完整可编辑项目、PNG + JSON、示例、测试和许可 |
| Wisp-Combined-RC1-Replay.gif | 从试玩入口采样的回放 |
| Wisp-Combined-RC1-Contact.png | 三背景对照与过渡关键帧 |
| SHA256SUMS.txt | 上述四个附件的 SHA-256 |

在仓库根目录运行 python3 tools/package_release.py。将 dist 中这五个文件作为同一版附件；在下载目录运行 sha256sum -c SHA256SUMS.txt。Windows 可用 Get-FileHash -Algorithm SHA256 核对。源码 ZIP 自身的哈希由独立清单记录，重新打包时应同步替换清单。该脚本仅写本地文件。

试玩 SHA-256 为 d12e2f89fb8e1505f14be96b5a1aefd175bec39c8d0ac4709449ae01ae43cb52。许可、上游固定版本和修改内容见 README 与 licenses/。
