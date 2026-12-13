# 更换素材与增加动作

1. 先复制 assets 到自己的工作分支。新的普通动作图保留透明底和独立格边界。更新 wisp.json 的纹理名、layout 中格尺寸及行列数。调整 stage.workRect，使脚掌接触原舞台基线。
2. 向 layout.animationRows 增加动作键，例如 stretch；row 指向新行，durationsMs 给每一非空源列配置一个正毫秒值。在 src/base.js 的 N 表加上 stretch 的按钮名称。
3. 在 workAnchors 按「行,列」为每格添加锚点。每个锚点与 events 中一个事件同索引，坐标为舞台上的整数网格位置。先参照相近姿势，再逐帧查看真实边界。切换时检查同一已释放碎片的 ID、位置与剩余格数。
4. 在 src/renderer.js 调整耳头、胸身与前爪的局部姿势分区；改定格使用 bridges。要导出新动作的进出 PNG，将动作键加入 tools/export-bridges.cjs 的清单并相应扩展其画布行数。
5. 运行 python3 tools/build.py 和 python3 tests/check.py。双击生成的 HTML，在三种背景上检查脚底、轮廓、眼睛、舌尖与动作接缝。新版本需相应扩充检查脚本中 RC1 的已知素材数和动作覆盖。

重新派生已有图集时只对动作图调用 tools/wisp_palette.py 的 recolor；Normal 原图不套色。用 tools/gaze.py 重新生成固定身体视线，用 tools/normal_reference.py 生成 Normal 完整循环。修改作者美术后保留署名、来源和改动说明。
