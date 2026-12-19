# Wisp 综合版 · v1.0.0

Wisp 是 **SST_WRTG** 的原创像素小猫。综合版把 Normal 的呼吸、眨眼和像素粒子，与形象版的八个动作及 16 向视线放在同一套动画里。主分支的试玩页提供与小猫共用同一像素网格的低亮度夜间房间：窗外星光与台灯缓慢变化，可一键切回纯色。背景会随暂停、低动态或系统减少动态设置停住。手机和电脑使用同一个入口。

- **直接试玩**：下载 [最新版离线试玩 HTML](downloads/Wisp-Combined-Offline.html)，在浏览器打开即玩，无需联网或安装字体。如果 GitHub 显示源码，点文件页的下载按钮。要下载首个正式发行包，请到 [v1.0.0 发行页](https://github.com/SSTWRTG/Wisp-Combined/releases/tag/v1.0.0)。
- **嵌入网页或 2D 项目**：看 [网页与 Godot 接入示例](examples/README.md)。输出包含网页模块、透明 PNG 图集、帧表和 Godot 示例。
- **修改和重建**：编辑本仓库的源码、时间线和底稿；按下文步骤在本地构建。看 [角色与署名](CHARACTER.md) 和 [变更记录](CHANGELOG.md)。
- **爱发电**：[SST_WRTG 的创作者主页](https://afdian.com/a/sst_wrtg)。试玩和源码仍免费公开，支持创作完全自愿。

喵叫时，尾尖从前爪旁轻抬一下，再自然落回；趴睡保留闭眼呼吸，尾尖和前爪采用原画色阶区分。左右踏步皆在原地。

**已知限制**：低动态模式下，自动演示会跳过部分中间定格，单独点播仍可查看。网页接入时，应用传入的 `onComplete` 若抛出异常，可能停止该实例后续播放，建议在应用回调内处理异常。

### 修改局部像素

- 在 `tools/tail.py` 编辑尾巴。坐标从 0 起算，画面左侧是尾弯，靠近前爪的 (43,84) 是普通坐姿的尾尖亮点。`BENDS`、`BELLY`、`CAPS` 分别画后沿、下沿与圆头，空格保留底层，点号露出背景。`INK` 直接取 S1 像素。`RIDGE` 记录内侧两格接六格的亮线，相邻位置每次最多走一格。`tools/grid.cjs` 的 `shade` 只管趴睡尾侧的五格分界。
- 在 `assets/routes.json` 的 `tip` 改抬尾时点。时间从对应动作格开始算，`return` 系列只用于中断，12 接回该时刻的 S1。`src/layers.js` 将一张尾部画稿放到原坐姿上。原 `tail` 时间表和 `tail/pins` 用于保持既有粒子发射位置。嘴型、爱心和头仍按原布局与 `assets/beats.json` 播放。
- `forefoot` 保留原爪尖，`reveal` 从 `working4` 提取原爪位后方已露出的腹侧毛色。另一侧只镜像这块毛色。支撑脚、尾巴和接地线按原图。爪边有部分透明度时，先铺腹侧再画爪边。第 90 行保留原来的离地间隙。抬放、中途打断和换脚共用同一套遮挡规则。
- `node tests/occlusion.cjs` 在真实 Canvas 上检查尾尖、连续八格内侧亮线、尾根、后腿、露出的地面、打断收势和趴睡分界。附加 rc.9 的离线 HTML 路径可以复现旧版失败。舔爪 370、422、490 毫秒的 (45,89) 仍有单独保护。

### 逐格复核

关闭粒子，打开试玩文件并在地址末尾加 `?qa`。下面的时间均相对触发动作的那一刻，单位为毫秒。表中动作可直接用按钮单独播放。

| 动作 | 重点时间 | 检查部位 |
| --- | --- | --- |
| `greeting` | 130、270、314、348、381、410、440、468、496、523、550、626、694、756、830、966 | 检查前爪旁的圆头、斜亮线和后沿。454 改点舔爪会保持当时的尾形再逐格落回 |
| `review` | 660、744、836、948、1098、1248、1398、1548、1698、1978 | 检查尾侧分界，948 与 1978 是闭眼呼吸相邻两圈的同一帧 |
| `movingLeft` 和 `movingRight` | 235、355、595、715、835、887 | 两次抬起、换脚、落脚时保留腹侧，爪尖不粘地 |
| `working` | 197、198、249、250、933、934、960、997、998 | 前爪离开后露出深色毛面。630 时改点待机，复查 824 时的半落爪 |

在打开 `?qa` 的本地文件控制台里复查一次中断。注释掉 `q.change('working', ...)` 就可以复查完整喵叫。换回普通操作请刷新页面。

```js
{
  Wisp.pause(true)
  const q = WispQA, t = 96000
  q.options.particles = false
  q.change('idle', t - 4000)
  q.change('greeting', t)
  q.change('working', t + 454)
  window.showWispFrame = ms => q.render(t + ms)
  showWispFrame(454)
}
```

继续输入 `showWispFrame(511)`、`showWispFrame(512)`、`showWispFrame(540)`、`showWispFrame(568)`、`showWispFrame(598)` 和 `showWispFrame(628)`。把 `t` 改为 `96000 + 5540` 可从 S1 自然卷尾时开始观察。

### 调整节拍和打断

- 单独播放 `working` 时，起势到 610 毫秒沿用原画。接着 `nuzzle` 保持 94 毫秒，爪尖向上收一格。`drawIn` 抬头 50 毫秒，`withdraw` 之后增加 `swing` 转腕 60 毫秒。总长为 1298 毫秒。时间由 `originals/Wisp_Atlas_Layout.json` 及 `assets/beats.json` 共同决定。
- 打断用 `assets/routes.json` 的 `release` 和 `src/timeline.js` 的 `releaseSteps`。先匹配局部姿势名，再用动作 ID 与帧号。脚已着地时不再补贴脚腕。已起跳须落地，睡稳后须先撑起。再次输入只替换待执行的目的动作。
- `tools/parts.py` 的 `stop` 复用眼、爪、尾的原位置。单独改这些姿势不会替换完整动作。新增局部颜色应从相应的原图材质取样，保留透明轮廓。

## 从空目录开始

1. 解压源码，在含 `package.json` 的根目录操作。实测 Python 3.12.16、Node.js 24.24.0 与 Chromium。首次装依赖通常需要网络。有相同依赖可以跳到下一步。

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements.txt
npm install --ignore-scripts
npx playwright install chromium
```

如使用已有 Chromium，跳过最后一行，并设置 `CHROMIUM` 为可执行文件的绝对路径。Playwright 用它在本机加载刚生成的离线入口，导出与玩家实际看到的同一批像素。构建和测试都只从项目内读角色资源。

2. 一条命令重建试玩、网页模块、图集和 Godot 示例。

```sh
python3 -B tools/build.py
```

3. 双击 `dist/Wisp-Developer.html` 试玩。按「自动演示全部」或逐项点按。点「原版待机」唤醒趴睡中的猫。双击 `dist/Wisp-Kit/web/index.html` 测两个实例。Godot 4 的导入入口为 `dist/Wisp-Kit/godot/project.godot`。运行时无需网络。

## 从哪里改

| 要改的内容 | 权威输入 | 修改办法 |
| --- | --- | --- |
| 待机和颗粒 | `originals/assets/Wisp_Base_Front_Pose.png`、`originals/render_wisp.py` | S1 唯一母稿及同目录渲染器。受下方两重锁保护 |
| 动作美术 | `originals/Wisp_Action_Atlas.png` | 原生每格 192 × 208。先在副本编辑，保留透明边、格位和支撑脚 |
| 动作时间 | `originals/Wisp_Atlas_Layout.json` | 对应 `animationRows.动作ID.durationsMs`，每格单位 ms。普通待机用独立 S1 时间线 |
| 小跳 | `originals/stage.json` 的 `hop` | 每项为源列、舞台高度偏移、时长。保留九段构造和落地顺序 |
| 进入、收势、取消 | `assets/routes.json`、`src/timeline.js` | 依次为姿势名、持有时长。后者管理连点、着陆和起身 |
| 趴睡入场 | `tools/poses.cjs`、`tools/descent.cjs` | 前者提供躯干和原始画稿。后者按原生格布置爪尖、弯肘、尾卷、耳朵和闭眼线，基于 `sigh` 切取下巴和趴姿局部。编辑眼位时同步 `originals/features.json`、`tools/parts.py` 中的眼皮遮罩 |
| 嘴尖、爪、支撑姿势 | `tools/parts.py`、`assets/beats.json` | 以 106 × 114 整格绘制局部姿势。每项是在原动作格内的起始毫秒和姿势名。`null` 回到原格。起始值必须递增且小于原格时长 |
| 毛色、眼白、爱心 | `tools/materials.cjs`、`originals/features.json` | 用 S1 色阶和实际表情位置。登记和裁切分别见 `tools/grid.cjs` 与 `originals/cut-geometry.json` |
| 脚底与坐趴对齐 | `originals/pivot.json` | `anchor` 是从左上角起算的整数坐标，默认 [53,91]。导出和 Godot 共用，不要按每帧外接框居中 |
| 视线、呼吸合成 | `tools/eye_layer.py`、`src/layers.js` | 16 向眼白在当前 S1 上绘制，闭眼优先。踏步时眼皮和爪下的呼吸沿同一时钟 |
| 输入、生命周期 | `src/input.js`、`src/player.js`、`src/mount.js` | 网页挂载、独立实例和回调。试玩专用按钮在 `src/studio.js` |
| 导出规则 | `tools/build.py`、`tools/export.cjs` | 所有输出均由源码生成。只编辑上表输入，派生 PNG、JSON 和 HTML 下次构建会被替换 |

**改时长的最小练习**。复制一份源码，只将 `originals/Wisp_Atlas_Layout.json` 里 `animationRows.greeting.durationsMs[0]` 从 140 改到 220。重新执行第 2 步，在下方 Godot 自测中看 `greetingAt300`。原版第 300 ms 为 `greeting1`，新值为 `greeting0`。动作总长从 966 ms 变为 1,046 ms。调试后还原输入再构建。

**更换美术**。工作图集的脸部、脚底与局部遮罩相互配合。替换不同轮廓时需要同步更新 `features.json`、`cut-geometry.json` 和 `tools/parts.py`。若只是换游戏里的角色，直接替换图集和帧表，见示例说明。S1 受 SHA-256 与逐帧 RGBA 保护。母稿摘要为 `2be661c8b27c4b5daa990c9ca608117856dc0a4818d69c5ae9b77585a4c37d91`。锁在 `tools/normal_reference.py` 和 `tests/reference/S1-240.json`，缺失或不符会停下，没有旧稿回退。另做新角色时应在独立副本建立自己的批准帧与校验，不要把失败结果写回这套 S1 基准。

## 回归与诊断

构建后在根目录运行以下命令。前一项运行真实浏览器测试。装有 Godot 后可再运行后两项。Godot 第一次导入会在输出目录生成本地缓存。

```sh
npm test
godot --headless --path dist/Wisp-Kit/godot --import
godot --headless --path dist/Wisp-Kit/godot -- --test
```

- `tests/same-clock.cjs` 在实际入口核对 240 帧、16 向完整眨眼、进入退出、心形和眼白、落地中断及历史异色。
- `tests/gestures.cjs` 检查新增局部定格、头部刚性移动、嘴部专色和青边。它也检查每个动作开关粒子后的可见像素。
- `tests/steps.cjs` 在双向各 240 个相位检查腕部贴片、真实落爪、回到当前拍的呼吸和眨眼。可传入外部同接口的 RC3.1 HTML 复现旧问题，预期非零退出。基准不用参与构建。
- `tests/descent.cjs` 逐一从 240 个相位触发趴下，检查闭眼、前爪接地、轮廓、眼线相对耳尖的落差、中途切换和再次趴下。用 `node tests/descent.cjs <上一版的离线HTML路径>` 可复现 rc.1 在 660 ms 的轮廓膨出、眼线跳动和眨眼重开，预期非零退出。新版本直接运行 `node tests/descent.cjs`。两次测试均从离线 Canvas 取像。
- `tests/interrupt.cjs` 在实际画布核对连点前后和中间姿势。用 `node tests/interrupt.cjs 路径/原版.html` 对 rc.2 会复现旧问题并非零退出。对照文件不参与构建。
- 另跑 `node tests/cadence.cjs`，可在真实时间触摸操作下检查普通、低动态、暂停和继续。依赖前台帧率，单独运行可避免和其他测试争用渲染时间。
- `tests/atlas.cjs` 仅用导出物还原图像，在每个时间片末端逐像素比较网页实画。另测 3,840 个方向与呼吸组合。
- `tests/web.cjs` 打开双实例页面，检查卸载、提前退出、回调、中断、跟随与监听隔离。Godot 自测会回读导入纹理，对照全部 RGBA，逐格走完 2D 场景并验证落点。

逐格检查可取毫秒偏移 0、120、208、288、364、436、504、576、660、744、836 和 948。把起点 19200 改为 21280 可测闭眼时按下。网页按真实输入相位选眼皮，独立 PNG 图集按帧表的固定参考相位导出。

在本地入口后加 `?qa` 再打开开发者控制台，可以固定时间诊断。普通入口不暴露这套接口。重载页面可重新开始一条干净时间线。

```js
Wisp.pause(true)
const q = WispQA
q.options.particles = false
const start = 19200
q.change("review", start)
for (const dt of [0, 120, 208, 288, 364, 436, 504, 576, 660, 744, 836, 948]) {
  const t = start + dt
  console.log(t, q.pose(t), q.render(t).list)
}
```

## 来源与许可

代码及说明见 [MIT](LICENSE)。美术 © SST_WRTG，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。请保留作者、来源、许可链接并说明改动。

- [CAT-normal · S1](https://github.com/SSTWRTG/CAT-normal/tree/608dcbfd78a6e81db1b64a150756de97f957bdc9) 提供待机母稿、呼吸、眨眼与原粒子逻辑，见 [美术授权](licenses/CAT-normal.md)。
- [CAT-work-pet](https://github.com/SSTWRTG/CAT-work-pet/tree/cd7170176b2c0cb489dc47e9fd98a08ed53051f6) 提供原动作图集、表情和视线，见 [美术授权](licenses/CAT-work-pet.md)。

派生工作包括统一毛色、整格登记、眼部与呼吸合成、局部姿势和时间线、三层图集、网页模块与 Godot 换角示例。未附第三方引擎、游戏或平台资源。


网页字体基于 Z Labs RoundPix 12px SC，作为 Wisp Pixel SC 网页子集随包分发。见 [字体来源](assets/fonts/NOTICE.txt) 和 [SIL OFL 1.1](assets/fonts/OFL.txt)。字体授权与代码及美术授权分开。
