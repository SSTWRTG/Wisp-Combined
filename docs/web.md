# 网页嵌入

打开 ../example/embed.html 可在离线 iframe 中操作全套控件。实际部署时，把播放器 HTML 和宿主 HTML 放在同一站点，修改 iframe 的 src 为相对路径。播放器会按容器宽度调整布局，触摸区支持拖动。canvas 默认透明，背景按钮用于同帧比较。

同源页面可在 iframe 已显示猫咪后绑定宿主按钮：

```js
const player = document.querySelector('iframe').contentWindow.Wisp;
player.play('working'); // 舔爪
player.pause(true);
player.pause(false);
player.play('review');  // 保持睡眠
player.play('idle');    // 自然起身
// 宿主移除 iframe 前
player.destroy();
```

组件在图片解码完成后提供 Wisp。跨域页面可使用 iframe 内置控件。桌面浏览器对 file: URL 的跨窗口控制有各自的同源策略；本地联调宿主 API 时，可在解压目录运行 python3 -m http.server 8000 --bind 127.0.0.1，再打开 http://127.0.0.1:8000/example/embed.html。可用的触发名见 src/base.js 的 N 表。
