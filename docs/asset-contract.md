# Wisp 综合版 · RC1

双击 **Wisp-Combined-RC1.html**，点「舔右前爪」「灵动小跳」或「闭眼趴睡」。鼠标移入活动区，或在手机上按住拖动。居中、离开或松手回正。趴睡持续到下一次动作指令。默认安静待机，手动启动演示。背景按钮循环灰绿、深灰和暖白。

## 从干净目录开始

解压后直接打开 HTML 即可离线运行。编辑后在项目根目录执行 `python3 tools/build.py`，再执行 `python3 tests/check.py`。这两步只需要 Python 标准库。网页嵌入参见 `example/embed.html`。同源页面可经 iframe 的 contentWindow.Wisp 调用 play('hop')、pause(true)、pause(false)、destroy()。销毁会撤除监听并停表，重新挂载可重载 iframe。浏览器对 file: 页跨窗口脚本的限制各异，直接嵌入无需跨窗口访问。

## 素材合同

- `assets/wisp.json` 是播放器配置。坐标原点为透明舞台左上角，x 向右、y 向下，时长单位毫秒。舞台 424 × 456，纹理采样用最近邻。
- `normal.png` 是无粒子 Normal 图集，normalCell 给出格宽、格高和列数，normalIds 把 240 个 40 ms 时刻映射到格号。原版带粒子的 `normal-cycle.png` 每行 16 格，每格 106 × 114，放大四倍。启动及所有在飞碎片均来自 Normal 的待机阶段使用完整原版帧。
- `actions.png` 含全部 73 个非空格。普通动作的源矩形为 (col × frameWidth, row × frameHeight, frameWidth, frameHeight)，按 durationsMs 各显示一次。动作显示到 stage.workRect。review 正片循环，其他动作播放完回待机。hop 数组逐项给出源列、纵向偏移与定格毫秒。不要把正片的桥接时间算入源帧。
- `gaze.png` 将 16 个已校色原眼形登记在同一身体轮廓上。从正上方起每 22.5° 顺时针一格，每行八格。原图集保留各方向的原始全身格。
- `bridges.png` 和 `bridges.json` 是可单独导入的透明过渡帧，每格为完整舞台。以 In 接正片、Out 回待机。导出的常规出入以固定待机相位为样本；网页打断时从屏幕当前姿势现场生成桥接。耳头、胸身和前爪分别换姿，4 像素为一步，每帧独立定格。
- `example/native.py` 示范从 JSON 和 PNG 提取逐帧图像、时长及包围盒；运行需 Pillow。引擎可直接采用同一矩形、锚点与时钟。粒子持有全局时钟，切换动作时继续计时。events 指定释放侧、附着时长、速度、上升、碎片格、回填时间与侵蚀次序，anchors、workAnchors 按事件索引对应。释放后沿原释放点计算位置。

## 修改

1. 替换美术时保留 originals 中带署名的输入，在 assets 使用新的派生 PNG。尺寸变化应同步更新 layout 和 stage.workRect。按同背景核对白眼睛、舌尖、脚掌和真实轮廓。换轮廓后要重新登记 workAnchors，锚点在舞台坐标内按 4 像素对齐。渲染器在指定高度搜索当前帧真实边界。
2. 新动作在 layout.animationRows 添加名字、行号和 durationsMs，在 src/base.js 的 N 增加按钮名。按各源格在 workAnchors 添加与事件数量一致的锚点；动作图集必须包含对应行。改小跳用 hop，改进出定格用 bridges；改混合姿势分区用 src/renderer.js。修改后重新构建。要同步导出标准桥接图集，修改 tools/export-bridges.cjs 的动作清单并运行。
3. src/core.js 可单独载入，WispCore.frame、sector、rect 负责帧索引、方向和图集矩形。timeline.js 负责触发历史和时间轴；particles.js 维护轮廓缺口、逐格回填、释放轨迹和侵蚀；input.js 适配 Pointer Events；renderer.js 绘制离散像素姿势；player.js 负责示例宿主、暂停与卸载。原生宿主可读取 PNG 和 JSON 并替换 Canvas 绘制层。
4. 取消「粒子」或「指针跟随」即时生效。「低动态」默认跟随系统，降低刷新节奏。动作键为手动触发，操作系统偏好可在页面覆盖。
5. tools/wisp_palette.py 的 recolor 是已审 LUT。只对 originals/Wisp_Action_Atlas.png 生成 assets/actions.png。tools/gaze.py 可重建固定身体视线，tools/normal_reference.py 可从上游原图重建待机循环。这些美术工具需要 Pillow、NumPy、SciPy。

## 诊断与许可

浏览器打开 HTML 加 ?qa 可获取 WispQA。render(ms) 返回 list，每项为事件 ID、横纵坐标及剩余格数。在同一释放周期内对比切换前后的 ID 和位置。pose(ms) 可查正片或桥接、源列和跳跃偏移。Wisp.pause(true) 可固定时钟；#cat 的 data-state、data-frame、data-phase、data-step、data-tiles 反映画面。

可在有 Playwright 和 Chromium 的环境运行 tests/browser.cjs、tests/continuity.cjs，设置 CHROMIUM 为浏览器可执行文件路径。tests/capture.cjs 接收帧输出目录，从正式 HTML 的渲染器取样；tools/review.py 将其制成回放和对照图。提交、PR 和手动 GitHub Actions 配置在 .github/workflows/check.yml。测试结果见 ACCEPTANCE.md。

美术 **SSTWRTG**，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权；代码、说明使用随附 MIT LICENSE。两套上游许可原文见 licenses/。来源为 [CAT-normal](https://github.com/SSTWRTG/CAT-normal/tree/0bbd67362eabc7291e92bf236d2b09095315d8e6) 和 [CAT-work-pet](https://github.com/SSTWRTG/CAT-work-pet/tree/cd7170176b2c0cb489dc47e9fd98a08ed53051f6)。本版增加派生毛色、眼形登记、跳跃时序、像素桥接、跨姿势粒子及离线播放控件。originals 保留输入图和 Normal 渲染源。
