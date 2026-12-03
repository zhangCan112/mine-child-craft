## mc_player.gd — public
## 职责：McPlayer 占位（票 W1-06 契约 7）——仅类声明，W2-03 填 23 成员（物理/伤害/背包等）
## interface: 无成员（W2-03 起 23 个）
## 依赖: 无（CharacterBody3D）
## 可测性: T1 门禁计成员 ≤ 23；W2-03 起 GUT test_player_physics
## 禁止事项: 本票零成员；物理 / 相机 / 输入一律 W2-03
class_name McPlayer
extends CharacterBody3D
