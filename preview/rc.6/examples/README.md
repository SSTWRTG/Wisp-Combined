# Wisp Kit · 0.1.0-rc.6

美术 © SST_WRTG · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · 代码 MIT。以下路径从已导出的 Kit 根目录算起。源码用户先在源码根目录执行 `python3 -B tools/build.py`，再进入 `dist/Wisp-Kit`。

## 3 步接入网页

1. 复制 `web/wisp.js`。内含播放器和资源，无框架或外网请求。双击 `web/index.html` 可以先看两个实例。直接走文件协议时使用经典脚本。
2. 为每只猫预留一个容器，调用 `mount`。容器最少留 106 个物理像素宽，以便整倍显示。页面示例可直接存放在 `wisp.js` 旁边。
3. 页面离开时调用 `destroy()`。它会移除本实例的画布、事件监听、尺寸观察器及动画循环。

```html
<!doctype html>
<meta charset="utf-8">
<div id="cat" style="width:212px"></div>
<button id="jump">小跳</button>
<script src="wisp.js"></script>
<script>
const cat = WispKit.mount(document.querySelector('#cat'), {
  onStateChange(now, before) { console.log(before, now) },
  onComplete(action) { console.log('自然播完', action) }
})
document.querySelector('#jump').onclick = () => cat.play('hop')
addEventListener('pagehide', e => { if (!e.persisted) cat.destroy() })
</script>
```

使用模块的项目可在同源 HTTP 环境下 `import { mount } from './web/wisp.mjs'`。请让 `wisp.js` 和 `wisp.mjs` 相邻。两种写法共用同一播放器。需支持现代 Canvas、Pointer Events、ResizeObserver 与 AbortController。

| 方法或选项 | 行为 |
| --- | --- |
| `const cat = WispKit.mount(element, options)` | 立即返回实例。`await cat.ready` 等待纹理解码。可选 `follow`、`particles`、`paused`、`low`、`label` |
| `cat.play(id)` | 按下表的 ID 播放。用 `idle` 回正或唤醒。连点时沿当前姿势短暂收势，保留最后一次输入。小跳先落地 |
| `cat.look(0)`、`cat.look(4)`、`cat.look(-1)` | 上、右、回正。方向为 0 到 15，从上顺时针，每步 22.5°。休眠时忽略视线 |
| `cat.setFollow(false)` | 关闭真实鼠标与触控跟随。代码仍可调用 `look` |
| `cat.pause(true)`、`cat.pause(false)` | 暂停或恢复本实例的动画时钟 |
| `cat.setParticles(false)`、`cat.setLowMotion(true)` | 开关粒子和低动态模式。初始低动态遵循系统偏好。手动触发的动作按关键姿势绘制，环境动画保留低频显示 |
| `cat.pose()`、`cat.canvas` | 当前逻辑姿势和实际画布。动画信息也在画布的 `dataset` 上 |
| `onStateChange(now,before)` | 初次显示和状态 ID 改变时触发。初次 `before` 为 `null` |
| `onComplete(action)` | 具名的一次性动作自然结束才触发。被后续指令中断、取消、持续待机和睡眠均不触发 |

| 动作 ID | 内容 | 模式 |
| --- | --- | --- |
| `idle` | S1 呼吸、两次眨眼和粒子 | 9,600 ms 循环 |
| `movingLeft`、`movingRight` | 向左或向右原地踏步 | 单次，无世界坐标位移 |
| `greeting` | 爱心喵叫 | 单次 966 ms，尾部有独立的逐格摆动 |
| `working` | 舔右前爪 | 单次 1298 ms，含嘴边接触和落爪 |
| `hop` | 原地小跳 | 压身后完成落地再切换 |
| `waiting` | 好奇歪头 | 单次 |
| `sad` | 伤心眼 | 单次 |
| `review` | 趴下、闭眼呼吸、起身 | 入场 948 ms。中段持续，收到下一条指令才醒 |

## 在 Godot 4 换角

1. 在项目管理器导入 `godot/project.godot`，运行主场景。没有插件依赖。按 Tab 在占位方块与 Wisp 间切换。左右方向键原地踏步，空格小跳，I 待机，M 喵叫，L 舔爪，T 歪头，S 伤心，R 睡觉。
2. 看 `godot/main.gd` 的 `swap_actor`、`show_frame` 和 `fit`。保留一个 Sprite2D，切换纹理和区域。角色根点为 `foot`，左上角为 `foot - anchor × 整数倍率`。改变窗口后重新算倍率和支点。小于原生一格时保持 1× 并允许裁切。
3. 在自己的场景里用同一方法替换占位角色。用无损导入、最近邻过滤，关闭 mipmap、预乘和 `Process > Fix Alpha Border`。默认的透明边修补会改写低透明度像素。示例已配置。嵌入旧项目时重新导入。如果打包游戏，记得把 `art/*.json` 加入非资源文件导出列表。

自测从 Kit 根目录执行。无窗口测试会真正导入图集、实例化场景、切换角色、检查锚点和回读纹理。

```sh
godot --headless --path godot --import
godot --headless --path godot -- --test
```

## 直接读取 PNG 与 JSON

只复制 `godot/art/` 即可使用完整的原生素材。读 `wisp.json`，要求 `schema` 为 `wisp.atlas/1`。所有矩形均按像素从左上角计，格式为 [x,y,宽,高]。透明 106 × 114 格的脚底统一对准 [53,91]，坐姿和趴姿共用同一原点。小跳的升降已经画在格内。不要再按可见边界裁切。

- **本体**。按 `actions[id].frames` 顺序取 `body.png` 的 `rect`，保持 `ms` 毫秒。同一张画可能多次出现，原因是粒子或眼睛的节拍独立。区间均为相对动作开头的毫秒，含起点、不含终点。`clipMs` 是主体段，`durationMs` 包含进入、一个主体周期和收势。一次性片段播完回待机。`review` 在 `loopMs` 中闭眼循环，切换时执行 `wakeMs`。小跳在 `commitMs` 内只更新待执行的最后一条输入，落地再切。
- **粒子可选**。先画本体。以 `frame.fx` 索引 `particles.frames`。在角色的透明中间层逐组三元数 [x,y,宽] 清除 `clear` 指定的一行，再用 `fx.png` 对应 `rect` 覆盖。最后将整层画进游戏。直接画到场景背景上再挖洞会擦掉背景。
- **视线可选**。仅在待机上使用。在粒子之后，以 `eyes.png` 的 `frame.under` 盖住原眼，再画 `gaze.directions[d].rect`。半闭 `lid=1` 时画 `frame.half` 并按方向的 `halfOffset` 整格偏移。全闭 `lid=2`、回正或离开则都不盖。方向里的 `focus` 可用作眼神中间格。这里共 16 对眼睛，共用当下的身体。
- **交互边界**。图集演示以相位零进入每个动作，给出一段确定的播放路径。Godot 小场景演示本体、支点、循环、切换、落地队列和睡醒。连续视线、按任意时刻的真实轮廓脱离的粒子和所有早退姿势由网页内核运算。需要完全一致时请使用网页模块或移植源码中的 `timeline.js`、`layers.js` 和 `particles.js`。

场景没有角色移动、碰撞或游戏专有 MOD 格式。未针对特定游戏、原生手机运行时或发行平台适配。

## 署名

代码与文档遵循 [MIT](LICENSE)。Wisp 像素美术 © SST_WRTG，来自 [CAT-normal](https://github.com/SSTWRTG/CAT-normal/tree/608dcbfd78a6e81db1b64a150756de97f957bdc9) 和 [CAT-work-pet](https://github.com/SSTWRTG/CAT-work-pet/tree/cd7170176b2c0cb489dc47e9fd98a08ed53051f6)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。派生版本调整了毛色、眼部合成、动作衔接、局部姿势和图集格式。再分发请保留作者、来源、许可和修改说明。

