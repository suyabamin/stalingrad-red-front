extends StaticBody3D
class_name Interactable
## Base class for world objects the player can use with the interact key.
## The player drives progress each physics frame; this class owns the
## begin / update / cancel / complete lifecycle and its cooldown, so the
## interface is identical for instant and timed interactions.

signal interaction_started(actor: Node3D)
signal interaction_progress_changed(progress: float)
signal interaction_completed(actor: Node3D)
signal interaction_cancelled(actor: Node3D)

@export var prompt_text: String = "Interact"
## Seconds the key must be held. Zero means instant.
@export_range(0.0, 30.0, 0.1) var interaction_duration: float = 0.0
@export var repeatable: bool = false
@export_range(0.0, 60.0, 0.1) var cooldown_seconds: float = 0.0
@export var enabled: bool = true

var _active_actor: Node3D
var _elapsed: float = 0.0
var _cooldown_remaining: float = 0.0
var _consumed: bool = false

func _process(delta: float) -> void:
	if _cooldown_remaining > 0.0:
		_cooldown_remaining = maxf(0.0, _cooldown_remaining - delta)

func can_interact(_actor: Node3D) -> bool:
	return enabled and not _consumed and _cooldown_remaining <= 0.0 and _active_actor == null

func is_interacting() -> bool:
	return _active_actor != null

func get_progress() -> float:
	if interaction_duration <= 0.0:
		return 1.0 if _active_actor != null else 0.0
	return clampf(_elapsed / interaction_duration, 0.0, 1.0)

func get_prompt() -> String:
	return prompt_text

## Starts an interaction. Returns false when it cannot start.
func begin_interaction(actor: Node3D) -> bool:
	if actor == null or not can_interact(actor):
		return false
	_active_actor = actor
	_elapsed = 0.0
	interaction_started.emit(actor)
	interaction_progress_changed.emit(get_progress())
	if interaction_duration <= 0.0:
		_complete()
	return true

## Advances a timed interaction. Called by the player while the key is held.
func update_interaction(delta: float) -> float:
	if _active_actor == null:
		return 0.0
	_elapsed += maxf(0.0, delta)
	interaction_progress_changed.emit(get_progress())
	if _elapsed >= interaction_duration:
		_complete()
	return get_progress()

## Cancels the active interaction without completing it.
func cancel_interaction(actor: Node3D = null) -> void:
	if _active_actor == null:
		return
	if actor != null and actor != _active_actor:
		return
	var cancelled_actor := _active_actor
	_active_actor = null
	_elapsed = 0.0
	interaction_cancelled.emit(cancelled_actor)
	interaction_progress_changed.emit(0.0)

func _complete() -> void:
	var actor := _active_actor
	_active_actor = null
	_elapsed = 0.0
	if not repeatable:
		_consumed = true
	_cooldown_remaining = cooldown_seconds
	_on_interaction_completed(actor)
	interaction_completed.emit(actor)
	interaction_progress_changed.emit(0.0)

## Override in subclasses to apply the effect of a completed interaction.
func _on_interaction_completed(_actor: Node3D) -> void:
	pass
