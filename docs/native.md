# App 与游戏引擎接入

复制 assets/。动作、视线和过渡图均为透明 PNG，纹理过滤选择 nearest，使用毫秒单调时钟。先执行 python3 example/native.py（需 Pillow），它打印喵叫的四个源列、各自持续时间与 alpha 包围盒。

动作参数取自 wisp.json 的 layout.animationRows[action]。从局部毫秒数依次扣除 durationsMs，第一次小于当前持续时间的索引即源列。横纵起点分别为 col × frameWidth 和 row × frameHeight；绘制矩形由 stage.workRect 指定。正片播放完接 bridges.json 对应 Out，睡眠取时长之和的模直到收到唤醒。小跳的列、偏移与持续时间直接取 hop。

Normal 的完整待机循环从 normal-cycle.png 取格，索引为 floor(timeMs / 40) % 240，16 列，格宽 106、高 114。绘制到 424 × 456。独立 gaze.png 每格 192 × 208，正上方为零，顺时针共 16 格。桥接参考图按 bridges.json 的格尺寸、行与 durationsMs 读取。标准样本包含固定待机相位的出入，任意时刻打断的算法见 src/timeline.js 和 src/renderer.js。

实时粒子还需接入 src/particles.js 的释放、回填与侵蚀规则，并保留足够长的姿势历史。引擎移植验收可复用 tests/continuity.cjs 中的时间点，把跨循环边界的位置与余格数和网页对照。
