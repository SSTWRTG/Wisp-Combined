# Wisp · SST_WRTG 的像素小猫

![Wisp 实际回放：待机、小跳、趴下、闭眼呼吸、起身与打断](evidence/Wisp-Combined-RC1-Replay.gif)

**Wisp 是 SST_WRTG 的个人角色。** 它的名字取意网名里 WRTG 的「When Roads Turn Grey」：路色转灰时，身边还留着一只安静的小猫。暖黑的轮廓、白眼睛和从毛边逐格散开的像素，是它最容易认出的样子。

这里是 Wisp 综合版的独立开源仓库。它可以住进网页、桌宠、App 或游戏：会呼吸、舔爪、望向指针，累了就闭眼趴睡。播放器无需联网，PNG 图集和 JSON 也能脱离网页使用。

**[查看 rc.6 预览源码](preview/rc.6/README.md)** · 从可编辑素材重建离线试玩、网页模块和 Godot 示例。喵叫抬尾的下沿衔接仍待完善，不替代下方 RC1 发行版。

**[下载首个候选版 RC1](https://github.com/SSTWRTG/Wisp-Combined/releases/tag/v0.1.0-rc.1)** · 离线试玩、可编辑源码、回放和校验值

更多角色说明请看 [Wisp 的形象与署名](CHARACTER.md)。

## 三步快速接入

1. 解压源码包，双击 [Wisp-Combined-RC1.html](Wisp-Combined-RC1.html)。先点「灵动小跳」，再点「闭眼趴睡」，最后点「原版待机」叫醒它。
2. 网页中把单文件放到自己的页面旁，加入 `<iframe title="Wisp 像素猫" src="./Wisp-Combined-RC1.html" width="480" height="760"></iframe>`。原生项目复制 [assets](assets)，根据 [原生接入](docs/native.md) 计算帧矩形。
3. 修改 [wisp.json](assets/wisp.json) 中的动作时长或定位，执行 `python3 tools/build.py`，刷新试玩。运行 `python3 tests/check.py` 检查构建。

## 文件导航

| 想做什么 | 从这里开始 |
| --- | --- |
| 打开试玩，嵌入控件，暂停或卸载 | [网页接入](docs/web.md) · [可直接打开的示例](example/embed.html) |
| 在 App 或游戏中读取透明素材 | [PNG + JSON 接入](docs/native.md) · [可执行的提帧例子](example/native.py) |
| 更换美术、添加动作、修改粒子锚点 | [编辑指南](docs/customize.md) · [完整素材合同与诊断](docs/asset-contract.md) |
| 查看真实轮廓、切换和触屏记录 | [验收记录](ACCEPTANCE.md) · [同帧三背景及过渡关键帧](evidence/Wisp-Combined-RC1-Contact.png) |
| 提交改动或反馈 | [贡献指南](CONTRIBUTING.md) · [变更记录](CHANGELOG.md) |
| 准备首个 Release | [发布说明与附件清单](release/RC1.md) · [复现打包脚本](tools/package_release.py) |

## 兼容边界

已在 Chromium 桌面与 390 × 844 模拟触屏视口验证。交互依赖 Canvas 2D、Pointer Events、requestAnimationFrame、AbortController 和 matchMedia。实体手机、Safari、Firefox 及原生引擎尚待测试。原生示例覆盖图集裁切和帧时长；接入目标平台时需要自行绑定绘制、输入与生命周期。

## 作者与许可

Wisp 像素美术作者 **SST_WRTG**。美术使用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，代码和说明使用 [MIT](LICENSE)。原始项目为 [CAT-normal](https://github.com/SSTWRTG/CAT-normal/tree/0bbd67362eabc7291e92bf236d2b09095315d8e6) 和 [CAT-work-pet](https://github.com/SSTWRTG/CAT-work-pet/tree/cd7170176b2c0cb489dc47e9fd98a08ed53051f6)。本版派生动作毛色、固定视线身体、配置小跳并增加过渡帧、跨动作粒子和离线播放控件。随包保留 [Normal 美术许可](licenses/CAT-normal.md) 和 [动作美术许可](licenses/CAT-work-pet.md)。
