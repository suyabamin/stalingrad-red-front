class_name SynthAudio
extends RefCounted
## Original procedurally synthesized audio (Phase 3).
## Every sound here is generated from math at runtime — no recorded or
## third-party samples, so there is no license question. Deterministic
## seeds keep the sounds identical between runs.

const SAMPLE_RATE := 22050

static var _cache: Dictionary = {}

static func german_fire() -> AudioStreamWAV:
	# Sharper, higher crack than the Soviet Mosin so the player can tell
	# incoming German fire from their own rifle by ear.
	return _cached("german_fire", func() -> AudioStreamWAV:
		var samples := _blank(0.38)
		var rng := _rng(4101)
		var lp := 0.0
		for i in samples.size():
			var t := float(i) / SAMPLE_RATE
			var crack := rng.randf_range(-1.0, 1.0) * exp(-t * 55.0)
			lp = lerpf(lp, rng.randf_range(-1.0, 1.0), 0.12)
			var body := lp * exp(-t * 16.0) * 0.8
			var thump := sin(TAU * lerpf(120.0, 55.0, t / 0.38) * t) * exp(-t * 22.0) * 0.55
			samples[i] = clampf(crack * 0.9 + body + thump, -1.0, 1.0)
		return _encode(samples))

static func german_reload() -> AudioStreamWAV:
	return _cached("german_reload", func() -> AudioStreamWAV:
		var samples := _blank(1.25)
		_click(samples, 0.05, 2600.0, 0.5)
		_click(samples, 0.38, 1800.0, 0.65)
		_click(samples, 0.72, 2200.0, 0.55)
		_click(samples, 1.05, 3200.0, 0.7)
		return _encode(samples))

static func footstep(variant: int) -> AudioStreamWAV:
	return _cached("footstep_%d" % variant, func() -> AudioStreamWAV:
		var samples := _blank(0.19)
		var rng := _rng(7200 + variant * 131)
		var lp := 0.0
		var grit := 0.0
		for i in samples.size():
			var t := float(i) / SAMPLE_RATE
			lp = lerpf(lp, rng.randf_range(-1.0, 1.0), 0.06)
			grit = lerpf(grit, rng.randf_range(-1.0, 1.0), 0.35)
			var env := exp(-t * 26.0)
			samples[i] = clampf((lp * 0.85 + grit * 0.22) * env, -1.0, 1.0)
		return _encode(samples))

static func landing() -> AudioStreamWAV:
	return _cached("landing", func() -> AudioStreamWAV:
		var samples := _blank(0.34)
		var rng := _rng(9102)
		var lp := 0.0
		for i in samples.size():
			var t := float(i) / SAMPLE_RATE
			lp = lerpf(lp, rng.randf_range(-1.0, 1.0), 0.045)
			var thud := sin(TAU * lerpf(85.0, 45.0, t / 0.34) * t) * exp(-t * 15.0) * 0.7
			samples[i] = clampf(lp * exp(-t * 13.0) + thud, -1.0, 1.0)
		return _encode(samples))

static func wind_loop() -> AudioStreamWAV:
	return _cached("wind_loop", func() -> AudioStreamWAV:
		var duration := 4.0
		var samples := _blank(duration)
		var rng := _rng(3307)
		var lp := 0.0
		var lp2 := 0.0
		for i in samples.size():
			var t := float(i) / SAMPLE_RATE
			lp = lerpf(lp, rng.randf_range(-1.0, 1.0), 0.015)
			lp2 = lerpf(lp2, lp, 0.05)
			var gust := 0.55 + 0.45 * sin(TAU * t / duration) * sin(TAU * t / (duration * 0.5) + 1.3)
			samples[i] = clampf(lp2 * 2.4 * gust, -1.0, 1.0)
		# Crossfade the tail into the head so the loop has no click.
		var fade := int(0.25 * SAMPLE_RATE)
		for i in fade:
			var w := float(i) / fade
			samples[i] = lerpf(samples[samples.size() - fade + i], samples[i], w)
		var stream := _encode(samples)
		stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
		stream.loop_begin = 0
		stream.loop_end = samples.size()
		return stream)

static func artillery_rumble() -> AudioStreamWAV:
	return _cached("artillery", func() -> AudioStreamWAV:
		var samples := _blank(2.6)
		var rng := _rng(5511)
		var lp := 0.0
		for i in samples.size():
			var t := float(i) / SAMPLE_RATE
			lp = lerpf(lp, rng.randf_range(-1.0, 1.0), 0.02)
			var env := minf(t * 6.0, 1.0) * exp(-t * 1.7)
			var boom := sin(TAU * lerpf(58.0, 34.0, t / 2.6) * t) * exp(-t * 2.4) * 0.8
			samples[i] = clampf(lp * 1.8 * env + boom, -1.0, 1.0)
		return _encode(samples))

static func distant_battle() -> AudioStreamWAV:
	return _cached("distant_battle", func() -> AudioStreamWAV:
		var samples := _blank(3.2)
		var rng := _rng(6603)
		var lp := 0.0
		for i in samples.size():
			var t := float(i) / SAMPLE_RATE
			lp = lerpf(lp, rng.randf_range(-1.0, 1.0), 0.03)
			samples[i] = lp * 0.35 * exp(-t * 0.55)
		for burst in 7:
			_click(samples, 0.25 + burst * 0.42 + rng.randf_range(-0.08, 0.08), 700.0, 0.4)
		return _encode(samples))

static func mosin_fire() -> AudioStreamWAV:
	# Deep, long bolt-rifle boom: slower decay and lower thump than German crack.
	return _cached("mosin_fire", func() -> AudioStreamWAV:
		var samples := _blank(0.72)
		var rng := _rng(1201)
		var lp := 0.0
		for i in samples.size():
			var t := float(i) / SAMPLE_RATE
			var crack := rng.randf_range(-1.0, 1.0) * exp(-t * 38.0)
			lp = lerpf(lp, rng.randf_range(-1.0, 1.0), 0.07)
			var body := lp * exp(-t * 9.0) * 1.05
			var thump := sin(TAU * lerpf(95.0, 42.0, t / 0.72) * t) * exp(-t * 13.0) * 0.75
			samples[i] = clampf(crack * 0.85 + body + thump, -1.0, 1.0)
		return _encode(samples))

static func mosin_reload() -> AudioStreamWAV:
	# Bolt lift/pull, stripper-clip press, bolt close: spaced mechanical clicks.
	return _cached("mosin_reload", func() -> AudioStreamWAV:
		var samples := _blank(2.4)
		_click(samples, 0.08, 1500.0, 0.55)
		_click(samples, 0.42, 950.0, 0.65)
		_click(samples, 0.95, 2100.0, 0.45)
		_click(samples, 1.18, 1900.0, 0.4)
		_click(samples, 1.72, 1250.0, 0.6)
		_click(samples, 2.08, 2800.0, 0.7)
		return _encode(samples))

static func ppsh_fire() -> AudioStreamWAV:
	# Short, sharp SMG snap so 10 rps fire stays distinct, not a wash.
	return _cached("ppsh_fire", func() -> AudioStreamWAV:
		var samples := _blank(0.16)
		var rng := _rng(2302)
		var lp := 0.0
		for i in samples.size():
			var t := float(i) / SAMPLE_RATE
			var crack := rng.randf_range(-1.0, 1.0) * exp(-t * 85.0)
			lp = lerpf(lp, rng.randf_range(-1.0, 1.0), 0.2)
			var thump := sin(TAU * lerpf(160.0, 80.0, t / 0.16) * t) * exp(-t * 45.0) * 0.45
			samples[i] = clampf(crack * 0.8 + lp * exp(-t * 40.0) * 0.6 + thump, -1.0, 1.0)
		return _encode(samples))

static func ppsh_reload() -> AudioStreamWAV:
	return _cached("ppsh_reload", func() -> AudioStreamWAV:
		var samples := _blank(1.9)
		_click(samples, 0.06, 1700.0, 0.6)
		_click(samples, 0.55, 1100.0, 0.5)
		_click(samples, 1.05, 2400.0, 0.65)
		_click(samples, 1.55, 3100.0, 0.7)
		return _encode(samples))

static func flak_fire() -> AudioStreamWAV:
	# Fliegerfaust: hollow multi-tube whoosh-thump, no sharp rifle crack.
	return _cached("flak_fire", func() -> AudioStreamWAV:
		var samples := _blank(0.55)
		var rng := _rng(1944)
		var lp := 0.0
		for i in samples.size():
			var t := float(i) / SAMPLE_RATE
			lp = lerpf(lp, rng.randf_range(-1.0, 1.0), 0.10)
			var whoosh := lp * exp(-t * 7.0) * 1.15
			var thump := sin(TAU * lerpf(95.0, 48.0, t / 0.55) * t) * exp(-t * 11.0) * 0.8
			samples[i] = clampf(whoosh + thump, -1.0, 1.0)
		return _encode(samples))

static func plane_engine_loop() -> AudioStreamWAV:
	# Phase 13 layered piston-engine loop (original synthesis): low
	# fundamental + harmonics, 2-blade propeller pulse AM, exhaust pops
	# and filtered noise. 3 s loop, tail crossfaded into the head.
	return _cached("plane_engine", func() -> AudioStreamWAV:
		var duration := 3.0
		var samples := _blank(duration)
		var rng := _rng(10942)
		var lp := 0.0
		var phase := 0.0
		for i in samples.size():
			var t := float(i) / SAMPLE_RATE
			var rpm_wobble := 1.0 + 0.012 * sin(TAU * 0.7 * t) + 0.006 * sin(TAU * 2.3 * t)
			phase += TAU * 46.0 * rpm_wobble / SAMPLE_RATE
			var tone := sin(phase) * 0.42 + sin(phase * 2.0) * 0.30 + sin(phase * 3.0) * 0.16 + sin(phase * 4.5) * 0.08
			var prop := 0.72 + 0.28 * pow(0.5 + 0.5 * sin(phase * 2.0), 2.0)
			lp = lerpf(lp, rng.randf_range(-1.0, 1.0), 0.045)
			var exhaust := lp * 0.55 * (0.6 + 0.4 * sin(phase * 2.0 + 0.7))
			samples[i] = clampf((tone * prop + exhaust) * 0.85, -1.0, 1.0)
		var fade := int(0.3 * SAMPLE_RATE)
		for i in fade:
			var w := float(i) / fade
			samples[i] = lerpf(samples[samples.size() - fade + i], samples[i], w)
		var stream := _encode(samples)
		stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
		stream.loop_begin = 0
		stream.loop_end = samples.size()
		return stream)

static func dry_click() -> AudioStreamWAV:
	return _cached("dry_click", func() -> AudioStreamWAV:
		var samples := _blank(0.09)
		_click(samples, 0.005, 3400.0, 0.65)
		return _encode(samples))

static func impact_masonry() -> AudioStreamWAV:
	return _cached("impact_masonry", func() -> AudioStreamWAV:
		var samples := _blank(0.22)
		var rng := _rng(3403)
		var lp := 0.0
		for i in samples.size():
			var t := float(i) / SAMPLE_RATE
			lp = lerpf(lp, rng.randf_range(-1.0, 1.0), 0.28)
			samples[i] = clampf(lp * exp(-t * 30.0) * 0.9 + sin(TAU * 240.0 * t) * exp(-t * 55.0) * 0.25, -1.0, 1.0)
		return _encode(samples))


static func _cached(key: String, build: Callable) -> AudioStreamWAV:
	if not _cache.has(key):
		_cache[key] = build.call()
	return _cache[key]

static func _rng(seed_value: int) -> RandomNumberGenerator:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_value
	return rng

static func _blank(seconds: float) -> PackedFloat32Array:
	var samples := PackedFloat32Array()
	samples.resize(int(seconds * SAMPLE_RATE))
	return samples

static func _click(samples: PackedFloat32Array, at_seconds: float, freq: float, gain: float) -> void:
	var start := int(at_seconds * SAMPLE_RATE)
	var length := int(0.045 * SAMPLE_RATE)
	for i in length:
		var idx := start + i
		if idx >= samples.size():
			break
		var t := float(i) / SAMPLE_RATE
		samples[idx] = clampf(samples[idx] + sin(TAU * freq * t) * exp(-t * 140.0) * gain, -1.0, 1.0)

static func _encode(samples: PackedFloat32Array) -> AudioStreamWAV:
	var data := PackedByteArray()
	data.resize(samples.size() * 2)
	for i in samples.size():
		var value := int(clampf(samples[i], -1.0, 1.0) * 32767.0)
		data.encode_s16(i * 2, value)
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = SAMPLE_RATE
	stream.stereo = false
	stream.data = data
	return stream
