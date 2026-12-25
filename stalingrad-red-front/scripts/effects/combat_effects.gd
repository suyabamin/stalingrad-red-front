class_name CombatEffects
extends RefCounted
## Static facade over the pooled VFXManager (scripts/effects/vfx_manager.gd).
## Call sites keep the Phase 8 API; new systems (surface impacts, muzzle
## flash, explosions, persistent fire) go through the same pooled manager,
## one per scene root, so all six missions share identical effects and
## budgets. See docs/VFX_IMPLEMENTATION_REPORT.md.

const MANAGER_SCRIPT := preload("res://scripts/effects/vfx_manager.gd")

static func _manager(parent: Node) -> Node:
	if parent == null or not parent.is_inside_tree():
		return null
	var existing := parent.get_node_or_null("VFXPool")
	if existing != null:
		return existing
	var manager: Node = MANAGER_SCRIPT.new()
	manager.name = "VFXPool"
	parent.add_child(manager)
	return manager

## Bullet impact. Pass the raycast collider so the surface (concrete /
## brick / metal / wood / ground / glass / water) picks the right debris;
## hit_enemy forces the flesh response. Old 4-argument calls still work.
static func spawn_impact(parent: Node, position: Vector3, normal: Vector3,
		hit_enemy: bool = false, collider: Object = null) -> void:
	var manager := _manager(parent)
	if manager == null:
		return
	var surface := MANAGER_SCRIPT.classify_surface(collider, position, normal, hit_enemy)
	manager.spawn_impact(position, normal, surface)

static func classify_surface(collider: Object, position: Vector3,
		normal: Vector3, hit_enemy: bool = false) -> StringName:
	return MANAGER_SCRIPT.classify_surface(collider, position, normal, hit_enemy)

static func spawn_tracer(parent: Node, from: Vector3, to: Vector3) -> void:
	var manager := _manager(parent)
	if manager != null:
		manager.spawn_tracer(from, to)

## Full muzzle effect: flash, sparks, smoke and a pooled light.
## flash_scale 1 = rifle, ~1.7 = AA gun, ~3.4 = tank cannon.
static func spawn_muzzle_flash(parent: Node, position: Vector3,
		direction: Vector3, flash_scale: float = 1.0) -> void:
	var manager := _manager(parent)
	if manager != null:
		manager.spawn_muzzle_flash(position, direction, flash_scale)

## Smoke + sparks for shooters that already have a flash mesh and light
## on the barrel (player viewmodel, enemy, teammate rifles).
static func spawn_muzzle_smoke(parent: Node, position: Vector3,
		direction: Vector3, smoke_scale: float = 1.0) -> void:
	var manager := _manager(parent)
	if manager != null:
		manager.spawn_muzzle_smoke(position, direction, smoke_scale)

static func spawn_dust_puff(parent: Node, position: Vector3, puff_scale: float = 1.0) -> void:
	var manager := _manager(parent)
	if manager != null:
		manager.spawn_dust_puff(position, puff_scale)

static func spawn_flak_burst(parent: Node, position: Vector3) -> void:
	var manager := _manager(parent)
	if manager != null:
		manager.spawn_flak_burst(position)

static func spawn_hit_puff(parent: Node, position: Vector3) -> void:
	var manager := _manager(parent)
	if manager != null:
		manager.spawn_hit_puff(position)

## Shared explosion: flash + light, CC0 sprite fireball/smoke, procedural
## fireball, dust ring, debris, sparks, smoke column and scorch mark.
## kind: grenade / shell / artillery / tank / aircraft (default scale),
## or pass an explicit explosion_scale.
static func spawn_explosion(parent: Node, position: Vector3,
		explosion_scale: float = 0.0, kind: StringName = &"shell") -> void:
	var manager := _manager(parent)
	if manager != null:
		manager.spawn_explosion(position, explosion_scale, kind)

## Persistent burning fire (barrels, wrecks): flame sprite, embers,
## smoke and a flickering distance-gated light. Returns the fire root.
static func spawn_persistent_fire(parent: Node, position: Vector3,
		fire_scale: float = 1.0, label: String = "PersistentFire") -> Node3D:
	var manager := _manager(parent)
	if manager == null:
		return null
	return manager.spawn_persistent_fire(position, fire_scale, label)

static func pool_stats(parent: Node) -> Dictionary:
	var manager := _manager(parent)
	return manager.stats() if manager != null else {}

## Destroyed tank/aircraft: minutes of flames + dense rising smoke
## (CC0 threefx sheets only), embers, flicker. Returns the fire root.
static func spawn_wreck_fire(parent: Node, position: Vector3,
		fire_scale: float = 2.0, label: String = "WreckFire") -> Node3D:
	var manager := _manager(parent)
	if manager == null:
		return null
	return manager.spawn_wreck_fire(position, fire_scale, label)
