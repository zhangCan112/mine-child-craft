## mc_goal.gd — public
## 职责：行为基类（票 W7-02 契约 1）：第三层继承它写 AI；def.goals 里的子资源是模板，spawn 时按脚本复制（§1.1）
## interface: var controls · can_start / can_continue / start / stop / tick（6 成员，登记表 #10）· const MOVE / LOOK / JUMP / TARGET 位标志
## 依赖: 无（McEntity 仅作签名类型）
## 可测性: headless GUT（tests/unit/test_goal_selector.gd 的 FakeGoal 记录 start / stop / tick 计数）
## 禁止事项: goal 内不改 velocity / position / move_and_slide（用 nav_to / launch / teleport，API §3.4 不可做）；不读 delta、不 await；
##   索敌类 goal 不声明标志（controls = 0 即目标 goal，与移动 goal 并行）· start 内经 e.data["target"] 写目标（引擎保留键）
##   goal 无状态跨实体共享：不要在子类存实体引用（tick(e) 每刻传入）
class_name McGoal
extends RefCounted

# 位标志（结构常量，T3 global_allow 已含 1 / 2 / 4 / 8）：MOVE 移动 · LOOK 视线 · JUMP 跳跃 · TARGET 目标锁持有
const MOVE := 1
const LOOK := 2
const JUMP := 4
const TARGET := 8

var controls: int = 0


# 能否开始（可带概率，用 e.rng；种子由引擎按 world.seed 派生）
func can_start(_e: McEntity) -> bool:
	return false


# 每决策刻问，false → stop
func can_continue(_e: McEntity) -> bool:
	return false


# 开始（同 tick 内与 stop 成对，stop 先于新 start）
func start(_e: McEntity) -> void:
	pass


# 结束（被抢占 / can_continue 假 / remove_goal 时调用）
func stop(_e: McEntity) -> void:
	pass


# 运行中每刻（20 Hz）调用，决策刻也 tick；移动只经 e.nav_to，转向用 Node3D.look_at（原生）
func tick(_e: McEntity) -> void:
	pass
