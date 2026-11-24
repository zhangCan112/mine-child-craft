# 同类体素游戏的方块比例与世界尺度:一手惯例汇编

> 调研票:「缩方块 + 扩地图」Q2(同类体素游戏方块比例与世界尺度的一手惯例)。
> 日期:2026-11-23 · 性质:**只调研不决策,未动一行码**;只列事实与对比,取舍归 PO。
> 姊妹篇:performance-scaling.md(Q1 扩容账 + Q3a LOD 转正点)、lod-revival.md(Q3b/c)。

## TL;DR

1. **行业铁律:1 体素 = 1 单位**(MC 1 格=1 立方米;Godot 1 unit=1 meter 且引擎物理按此调校;vengi/Voxelize 明文「1 unit = 1 voxel」;voxel-tools 干脆把体素尺寸写死为 1、不许改)。
2. **玩家身高钉在 ~1.8 单位**(MC 0.6×1.8 碰撞盒/眼高 1.62;VS 二手线索 0.6×1.85/眼高 1.7)——**方块:身高 ≈ 1:1.8 是品类惯性比例**。本仓现状(config.js PLAYER height 1.8/eye 1.62)已与 MC 正典对齐。
3. **做大世界=加格数,不是缩方块**:MC 世界边界默认 ±29,999,984 格;VS 默认 1,024,000²×256、创建上限 X/Z 67,108,864。没有任何一家靠「把方块相对玩家缩小」做大世界感。
4. 要更细的粒度,品类惯例是**在格内做细分**(VS 精雕:1 格 = 16×16×16 子体素 = 4096 体素;MC 贴图 16×16/面),格本身不动。
5. voxel-tools 官方文档对「缩放」的口径可直接引用:「改 scale……结果看起来一样,只是更大,**不会多出任何细节**」。

## 1. Minecraft(minecraft.wiki,一手)

| 项 | 值 | 出处 |
|---|---|---|
| 方块尺寸 | 1 立方米/格 | minecraft.wiki /w/Block |
| 默认贴图密度 | 16×16 像素/面;资源包分辨率取 2 的幂最佳 | 同上 |
| 玩家碰撞盒 | 0.6×1.8 米(潜行 1.5 米) | minecraft.wiki /w/Player |
| 玩家眼高 | 1.62 米 | 同上 |
| 世界边界 | 默认 ±29,999,984 格(直径 59,999,968),命令可设上限约 ±30,000,000 | minecraft.wiki /w/World_border(REST wikitext 全文核对) |
| 渲染距离 | 选项上限 32 chunk;Fast/Fancy 典型 8-16 chunk | 经 docs/chunk-streaming-lod-research.md §1 转引 minecraft.wiki Options(该调研自带一手 URL,未重复抓取) |

→ 比例锚:**身高 1.8 格、眼高 1.62 格、门洞 2 格、方块:身高 = 1:1.8**。

## 2. Vintage Story(官方 wiki / 官方 API 文档,一手;玩家具体值二手)

| 项 | 值 | 出处 |
|---|---|---|
| 世界默认 | MapSizeX/Z 1,024,000 格、MapSizeY 256 | wiki.vintagestory.at/Server_Config(serverconfig.json 默认值) |
| 世界创建上限 | X/Z 67,108,864;Y 32,768(玩家活动上限 20,480) | wiki.vintagestory.at/Coordinates(页内引 vsapi GlobalConstants.cs) |
| 精雕分辨率 | 1 格 = 16×16×16 子体素(编辑器网格即一格) | wiki.vintagestory.at/Modding:VS_Model_Creator_tutorials(原话:"one block is 16x16x16 (The size of the grid)") |
| 实体尺寸语义 | CollisionBoxSize/EyeHeight 以米计 | apidocs.vintagestory.at(实体属性 API) |
| 玩家具体值 | **一手未得**:player.json 不在公开 GitHub 仓库(本轮已探 raw 与 GitHub API 多路径,连 assets/game 都 404——公共仓不镜像资产;文件实体在玩家安装目录 assets/game/entities/humanoid/player.json)。二手线索:Player Model Lib 模组页载明 vanilla CollisionBox [0.6, 1.85]、EyeHeight 1.7(mods.vintagestory.at/playermodellib,模组作者口径) | 见缺口 §5.1 |

## 3. 引擎/工具侧的「1 体素 = 1 单位」惯例(全部一手)

- **Godot 官方**:「Godot uses the metric system for everything in 3D, with 1 unit being equal to 1 meter. Physics and other areas are tuned for this scale.」(docs.godotengine.org,Introduction to 3D)
- **voxel-tools(Godot Voxel 插件官方文档)**:「Currently, the size of voxels is fixed to 1 space unit.」;对缩放的完整口径:「If you change `scale`……The result will look the same, just bigger, **no more details**. So if you want something larger with more details as a result, it is recommended to change these sizes instead of scaling everything.」(<https://voxel-tools.readthedocs.io/en/latest/smooth_terrain/> Voxel size 节)
- **vengi(voxel 工具集)**:「Vengi uses 1 unit in your mesh for one voxel.」(vengi-voxel.github.io/FAQ)
- **Voxelize(JS 体素引擎)**:「Since a voxel is exactly 1 unit in size, this is just a floor operation.」(docs.voxelize.io,ChunkUtils.mapWorldToVoxel)

→ 四家独立一手同口径:**体素单位是坐标系的原子,不做小数缩放;要"更大"就加格数(或加格内细节)**。

## 4. Lego Worlds——一手未找到(如实登记)

查了:TT Games/华纳兄弟官方无公开的砖块尺度/世界规格文档(websearch 只命中粉丝 wiki,不采)。二手线索仅记不引:粉丝 wiki 称世界为方形、边缘陡落虚空。**结论:无一手,不进惯例表。**

## 5. 本仓现状对照(js/config.js,一手)

- 方块 = 1 格单位;PLAYER:height 1.8 / eye 1.62 / 碰撞半宽 0.2(整体 0.4,窄于 MC 0.6——幼儿门洞对位余量,注释自述)/ 模型缩放 0.9(config.js:63-64)。**比例已与 MC 正典 1:1.8 一致**。
- 世界 160×160×48(config.js:10-12),chunk 16(:7),扩容旋钮 NCX/NCZ(:8-9)。
- 贴图:图集通道(16×16/面,MC 式)+ 纯色通道并存(mesh-core 四通道)。
- 视野口径:160² 对角线 226.3 < fogFar 230——任意站位全图不越雾,是现行 VIEW 设计基线(详见 performance-scaling.md §2.3)。

## 6. 对「缩方块 vs 扩地图」的事实性含义(算术,不做取舍)

- 感知尺度的自变量是**格数/玩家身高**,不是米。MC/VS 都钉死方块≈1 米、身高≈1.8 格,然后用天文格数(MC ±30M;VS 默认 1M²、上限 67M²)做大世界——没有先例靠缩方块。
- **缩方块(格相对玩家变小)= 同格数下世界相对玩家变大**:方块 0.5 格化 → 玩家身高从 1.8 格变 3.6 格,160² 世界从 ~89 身高宽变 ~178 身高宽;1 格高差从身高 56% 变 28%。**内存/网格/建场成本零变化**(格数不变;voxel-tools「scale 不加细节」同款口径——纯单位换算)。
- **扩地图(NCX/NCZ)= 真加格数**:内存/建场/面数全线性(详见 performance-scaling.md §1-§3)。
- **格内细分是第三条路(品类惯例)**:VS 精雕 16³ 子体素/MC 16×16 贴图都在格内加细节、格尺寸不动——对应到本仓即图集/薄块通道的加密,不触世界尺度。
- 贴图密度算术:缩方块后每面仍是 16×16 纹素,但每「玩家身高」的纹素密度 ×2(采样密度变化,非资产变化)。

## 7. 缺口登记

1. VS 玩家碰撞盒/眼高一手:公开 GitHub 仓不含资产(已探 `raw.githubusercontent.com/anegostudios/vintagestory` master 分支 entity/ 与 entities/ 两路径、GitHub API contents 列 assets/game,均 404);文件在购买后的本地安装目录。现存 best 证据 = 模组页二手值 [0.6, 1.85]/1.7 + 官方 API 语义(米制)。
2. Lego Worlds:无一手(§4)。
3. MC 渲染距离/图形档:经本仓调研文档转引,未本轮重抓(其自带一手 URL)。

## 8. 信源清单

外部(一手,URL 均本轮定位):
- minecraft.wiki REST:`https://minecraft.wiki/rest.php/v1/page/Block`、`.../Player`、`.../World_border`(wikitext 全文)
- wiki.vintagestory.at:`/Server_Config`、`/Coordinates`、`/Modding:VS_Model_Creator_tutorials`
- apidocs.vintagestory.at(实体属性 API,米制语义)
- voxel-tools:<https://voxel-tools.readthedocs.io/en/latest/smooth_terrain/>、<https://voxel-tools.readthedocs.io/en/latest/api/VoxelLodTerrain/>
- Godot:<https://docs.godotengine.org/en/stable/tutorials/3d/introduction_to_3d.html>
- vengi:<https://vengi-voxel.github.io/vengi/FAQ/>
- Voxelize:<https://docs.voxelize.io/api/client/classes/ChunkUtils>

外部(二手,仅线索不采为结论):
- mods.vintagestory.at/playermodellib(VS vanilla 碰撞盒/眼高值)
- lego-worlds.fandom.com(世界形状,未采)

仓库(一手):js/config.js:7-12/:34-43/:63-64/:106-115;js/mesh-core.js(四通道);docs/chunk-streaming-lod-research.md §1(转引);GLOSSARY「距离环」词条。
