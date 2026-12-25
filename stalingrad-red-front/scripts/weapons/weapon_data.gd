extends Resource
class_name WeaponData
## Tunable weapon definition shared by weapon scenes and the weapon manager.

@export var weapon_name: String = "Weapon"
@export_range(1, 1000, 1) var damage: int = 20
@export_range(0.1, 30.0, 0.1) var rounds_per_second: float = 1.0
@export_range(1, 200, 1) var magazine_capacity: int = 5
@export_range(0, 1000, 1) var starting_magazine_ammo: int = 5
@export_range(0, 5000, 1) var starting_reserve_ammo: int = 30
@export_range(0.1, 20.0, 0.1) var reload_duration: float = 2.0
@export var automatic: bool = false
@export_range(0.0, 0.2, 0.001) var recoil_strength: float = 0.025
@export_range(40.0, 80.0, 0.5) var ads_fov: float = 62.0
@export_range(1.0, 1000.0, 1.0) var maximum_range: float = 250.0
## Bolt-action weapons chamber one round separately from the internal
## magazine (5 in the magazine + 1 chambered for the Mosin-Nagant).
@export var bolt_action: bool = false
@export_range(0.1, 3.0, 0.05) var bolt_cycle_duration: float = 0.55
## Stripper-clip reload tops the internal magazine up from reserve instead
## of swapping a detachable magazine.
@export var stripper_clip_reload: bool = false
## Sustained automatic fire builds heat; at the limit the weapon locks out
## until it cools (PPSh-41).
@export var overheating: bool = false
@export_range(0.01, 2.0, 0.01) var heat_per_shot: float = 0.35
@export_range(1.0, 50.0, 0.5) var heat_limit: float = 10.0
@export_range(0.1, 20.0, 0.1) var heat_cooldown_per_second: float = 2.5
## Per-shot recoil offsets (x = yaw, y = pitch) cycled in order and reset
## after a pause, reload or weapon switch. Empty uses recoil_strength only.
@export var recoil_pattern: PackedVector2Array = PackedVector2Array()
## Phase 13 hand anti-aircraft weapon (Fliegerfaust-style): fires a
## spread of flak pellets that burst at the end of their flight.
@export var is_flak: bool = false
@export_range(1, 12, 1) var flak_pellets: int = 6
@export_range(0.0, 0.08, 0.001) var flak_spread: float = 0.022
## PU telescopic sight (Mosin sniper variant): ADS zooms the camera to
## scope_fov and shows the circular scope overlay. PPSh/Fliegerfaust
## keep iron sights (has_scope=false).
@export var has_scope: bool = false
@export_range(10.0, 60.0, 0.5) var scope_fov: float = 24.0
@export_range(1.0, 8.0, 0.1) var scope_magnification: float = 3.5
@export var fire_sound: AudioStream
@export var reload_sound: AudioStream
@export var empty_sound: AudioStream
@export var impact_sound: AudioStream
