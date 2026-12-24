class_name CombatEffects
extends RefCounted
## Phase 8: visible bullet feedback. Before this, a shot's only impact
## feedback was a tiny static 0.045 m sphere, so firing looked like
## nothing happened. Every effect is a short-lived node parented to the
## current scene that frees itself; node names are stable so the Phase 8
## check can assert that effects really spawn.

static func spawn_impact(parent: Node, position: Vector3, normal: Vector3, hit_enemy: bool = false) -> void:
	if parent == null:
		return
	var n := normal.normalized() if normal.length() > 0.001 else Vector3.UP
	# Spark burst: bright orange particles thrown back along the normal.
	var sparks := _particles("ImpactSparks", 18 if not hit_enemy else 10, 0.7,
		n, 65.0, Vector3(0.0, -9.0, 0.0), 2.4, 5.2, 0.014,
		Color(1.0, 0.62, 0.18), true)
	parent.add_child(sparks)
	sparks.global_position = position + n * 0.03
	# Dust / debris puff (red-brown mist when the round hits a soldier).
	var dust_color := Color(0.45, 0.16, 0.12, 0.5) if hit_enemy else Color(0.62, 0.55, 0.44, 0.38)
	var dust := _particles("HitPuff" if hit_enemy else "ImpactDust", 7, 0.8,
		(n + Vector3.UP * 0.6).normalized(), 45.0, Vector3(0.0, -0.5, 0.0),
		0.4, 1.1, 0.055, dust_color, false)
	parent.add_child(dust)
	dust.global_position = position + n * 0.05
	# Phase 12: ricochet streaks + lingering smoke wisp so impacts
	# read as real strikes, not a puff.
	if not hit_enemy:
		for i in 3:
			var streak := MeshInstance3D.new()
			streak.name = "RicochetStreak"
			var sm := CylinderMesh.new()
			sm.top_radius = 0.006
			sm.bottom_radius = 0.006
			sm.height = randf_range(0.35, 0.7)
			sm.radial_segments = 5
			streak.mesh = sm
			streak.material_override = _material(Color(1.0, 0.75, 0.35, 0.9), true)
			parent.add_child(streak)
			var bounce := (n + Vector3(randf_range(-0.7, 0.7), randf_range(0.1, 0.8), randf_range(-0.7, 0.7))).normalized()
			streak.global_position = position + bounce * 0.3
			streak.global_transform.basis = Basis(Quaternion(Vector3.UP, bounce))
			_fade_and_free(streak, 0.22, 1.0)
		var wisp := _particles("ImpactSmokeWisp", 5, 1.6,
			(n * 0.4 + Vector3.UP).normalized(), 30.0, Vector3(0.15, 0.55, 0.0),
			0.25, 0.6, 0.07, Color(0.42, 0.40, 0.37, 0.30), false)
		parent.add_child(wisp)
		wisp.global_position = position + n * 0.06
	# Brief flash + light so the impact reads even at distance.
	var flash := MeshInstance3D.new()
	flash.name = "ImpactFlash"
	var flash_mesh := SphereMesh.new()
	flash_mesh.radius = 0.11
	flash_mesh.height = 0.18
	flash_mesh.radial_segments = 10
	flash_mesh.rings = 6
	flash.mesh = flash_mesh
	flash.material_override = _material(Color(1.0, 0.72, 0.30, 0.85), true)
	parent.add_child(flash)
	flash.global_position = position + n * 0.04
	var light := OmniLight3D.new()
	light.name = "ImpactLight"
	light.light_color = Color(1.0, 0.62, 0.25)
	light.light_energy = 1.4
	light.omni_range = 3.0
	light.shadow_enabled = false
	flash.add_child(light)
	_fade_and_free(flash, 0.14, 1.8)
	if not hit_enemy:
		# Dark scorch mark that lingers a few seconds on the surface.
		var mark := MeshInstance3D.new()
		mark.name = "ImpactMark"
		var disc := CylinderMesh.new()
		disc.top_radius = 0.075
		disc.bottom_radius = 0.075
		disc.height = 0.006
		disc.radial_segments = 12
		mark.mesh = disc
		mark.material_override = _material(Color(0.08, 0.07, 0.06, 0.55), false)
		parent.add_child(mark)
		mark.global_position = position + n * 0.008
		if absf(n.dot(Vector3.UP)) < 0.999:
			mark.global_transform.basis = Basis(Quaternion(Vector3.UP, n))
		elif n.y < 0.0:
			mark.rotation.z = PI
		_fade_and_free(mark, 4.0, 1.0)

static func spawn_tracer(parent: Node, from: Vector3, to: Vector3) -> void:
	if parent == null or from.distance_to(to) < 0.1:
		return
	var tracer := MeshInstance3D.new()
	tracer.name = "Tracer"
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.009
	cyl.bottom_radius = 0.009
	cyl.height = from.distance_to(to)
	cyl.radial_segments = 6
	tracer.mesh = cyl
	tracer.material_override = _material(Color(1.0, 0.80, 0.42, 0.85), true)
	parent.add_child(tracer)
	tracer.global_position = (from + to) * 0.5
	var direction := (to - from).normalized()
	tracer.global_transform.basis = Basis(Quaternion(Vector3.UP, direction))
	_fade_and_free(tracer, 0.14, 1.0)

static func spawn_muzzle_smoke(parent: Node, position: Vector3, direction: Vector3) -> void:
	if parent == null:
		return
	var smoke := _particles("MuzzleSmoke", 6, 0.9,
		(direction + Vector3.UP * 0.35).normalized(), 24.0,
		Vector3(0.0, 0.55, 0.0), 0.7, 1.5, 0.045,
		Color(0.78, 0.78, 0.76, 0.32), false)
	parent.add_child(smoke)
	smoke.global_position = position

static func spawn_dust_puff(parent: Node, position: Vector3, puff_scale: float = 1.0) -> void:
	if parent == null:
		return
	var dust := _particles("DustPuff", 14, 1.1,
		Vector3.UP, 70.0, Vector3(0.0, -0.35, 0.0),
		0.5 * puff_scale, 1.3 * puff_scale, 0.09 * puff_scale,
		Color(0.60, 0.53, 0.43, 0.36), false)
	parent.add_child(dust)
	dust.global_position = position

## Phase 13: hand-AA flak burst — dark puff + orange sparks at the
## shell's burst point so near misses on a plane read clearly.
static func spawn_flak_burst(parent: Node, position: Vector3) -> void:
	if parent == null:
		return
	var puff := _particles("FlakBurstPuff", 12, 1.1, Vector3.UP, 80.0,
		Vector3(0.0, -0.4, 0.0), 0.8, 2.2, 0.16, Color(0.16, 0.15, 0.14, 0.55), false)
	parent.add_child(puff)
	puff.global_position = position
	var sparks := _particles("FlakBurstSparks", 10, 0.5, Vector3.UP, 180.0,
		Vector3(0.0, -6.0, 0.0), 2.5, 5.5, 0.02, Color(1.0, 0.62, 0.18), true)
	parent.add_child(sparks)
	sparks.global_position = position

static func spawn_hit_puff(parent: Node, position: Vector3) -> void:
	if parent == null:
		return
	var puff := _particles("HitPuff", 10, 0.7,
		Vector3.UP, 55.0, Vector3(0.0, -1.2, 0.0),
		0.4, 1.0, 0.05, Color(0.45, 0.16, 0.12, 0.5), false)
	parent.add_child(puff)
	puff.global_position = position

static func _particles(label: String, amount: int, lifetime: float, direction: Vector3,
		spread: float, gravity: Vector3, velocity_min: float, velocity_max: float,
		particle_radius: float, color: Color, glow: bool) -> CPUParticles3D:
	var particles := CPUParticles3D.new()
	particles.name = label
	particles.amount = amount
	particles.lifetime = lifetime
	particles.one_shot = true
	particles.explosiveness = 0.92
	particles.direction = direction
	particles.spread = spread
	particles.gravity = gravity
	particles.initial_velocity_min = velocity_min
	particles.initial_velocity_max = velocity_max
	particles.damping_min = 0.6
	particles.damping_max = 1.4
	particles.scale_amount_min = 0.7
	particles.scale_amount_max = 1.7
	particles.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	particles.emission_sphere_radius = 0.03
	var mesh := SphereMesh.new()
	mesh.radius = particle_radius
	mesh.height = particle_radius * 2.0
	mesh.radial_segments = 8
	mesh.rings = 5
	mesh.material = _material(color, glow)
	particles.mesh = mesh
	particles.fixed_fps = 30
	particles.emitting = true
	var cleanup := Timer.new()
	cleanup.one_shot = true
	cleanup.wait_time = lifetime + 0.4
	cleanup.timeout.connect(particles.queue_free)
	# Phase 9 bug fix: start() before entering the tree errored and the
	# timer never ran, so effect nodes accumulated forever (lag).
	cleanup.autostart = true
	particles.add_child(cleanup)
	return particles

static func _material(color: Color, glow: bool) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	if color.a < 1.0:
		material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	if glow:
		material.emission_enabled = true
		material.emission = Color(color.r, color.g, color.b)
		material.emission_energy_multiplier = 2.5
	return material

static func _fade_and_free(node: MeshInstance3D, duration: float, grow: float) -> void:
	if not node.is_inside_tree():
		return
	var material := node.material_override as StandardMaterial3D
	var tween := node.create_tween()
	tween.set_parallel(true)
	if material != null:
		tween.tween_property(material, "albedo_color:a", 0.0, duration)
	if grow != 1.0:
		tween.tween_property(node, "scale", node.scale * grow, duration)
	tween.chain().tween_callback(node.queue_free)
