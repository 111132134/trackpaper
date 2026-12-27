# TrackPaper

Turn a GPX walk into a printable route map and elevation profile. Hover over a bend to find its elevation, or slide along the profile to locate a climb on the map.

把步行 GPX 做成可打印的路线图。指向路线上的弯道可以查海拔，沿剖面移动也能反查一段爬坡在地图上的位置。

![TrackPaper with a fictional two-part walk and its elevation profile](docs/preview.png)

## Try a route

Open `index.html` directly. No install, server or map tiles. Both built-in GPX tracks are fictional. Paper Fir Ridge crosses 180° longitude with a break. Lantern Inlet has a gap in its elevation data. Sample GPX saves the entire sample, even after cropping the view.

1. Open a GPX file and enter a map title. Drag the start and finish controls to crop by cumulative distance. Full route restores both ends.
2. Trace the route with the pointer, touch or arrow keys on the slider. The round symbol marks the start and the square marks the finish.
3. Export a standalone SVG or a 3072 × 2562 PNG. Print in landscape with browser headers and footers off. The interactive cursor stays off the printout.

## 使用

解压后双击 `index.html`，离线使用。两个内置样例都是虚构路线。“纸杉岭”跨过反经线，中间有断点。“灯湾小径”缺少一段海拔。点“示例 GPX”下载完整样例。裁剪只影响地图和剖面。

1. 打开 GPX，填好图名。拖动起点和终点按累计里程裁剪，点“恢复全程”可还原。
2. 鼠标或手指在路线和剖面上移动，也可选中“沿线查看”滑块后按方向键。圆点标起点，方块标终点。
3. 导出独立 SVG 或 3072 × 2562 PNG。横向打印时关闭浏览器页眉和页脚。联动光标不印在图上。

## Measurements and privacy · 测量与隐私

- GPX input uses UTF-8, up to 8 MiB and 50,000 track or route points. Segments need two distinct positions. Gaps add no distance. Waypoints are ignored.
- 读取 UTF-8 GPX，最大 8 MiB，最多 50,000 个轨迹点或路线点。每段至少需要两个不同位置，断点间不计里程。忽略独立航点。
- Distance follows great-circle arcs on a sphere. The grid uses a local azimuthal equidistant projection. Its ruler is approximate away from the centre. Routes must stay within 1,000 km of that centre. Elevation change sums adjacent readings within a segment. GPS noise can inflate totals.
- 里程按球面大圆距离计算。网格用局部等距方位投影，离中心较远时比例尺为近似值，只适用于距投影中心 1000 公里以内的路线。爬升和下降只累加同一段内相邻的有效海拔差，定位噪声可能使数值偏大。
- Coordinates, recording times and file metadata stay out of map exports. Check the title and route shape before sharing. Either can reveal a location.
- 导出的地图不带原始坐标、记录时间或文件元数据。分享前请检查图名和路线形状，两者都可能暴露位置。

Run `node --test` with Node.js 20+ for the geometry tests. 在项目目录运行同一命令可测试投影、距离和剖面逻辑。

[MIT](LICENSE) · #deClaude
