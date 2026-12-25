extends Control
class_name ScopeOverlay
## Circular PU-scope style overlay drawn over the magnified (FOV-zoomed)
## camera view. No second viewport: the main camera FOV does the
## magnification, this only masks the edges and draws the reticle, so it
## costs nothing on the UHD 620.

var kick: float = 0.0  # recoil kick, decays in WeaponManager

func _ready() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	visible = false

func _draw() -> void:
	var rect := get_rect()
	var center := rect.size * 0.5 + Vector2(0.0, kick * 900.0)
	var radius: float = minf(rect.size.x, rect.size.y) * 0.46
	var black := Color(0.0, 0.0, 0.0, 0.97)
	# Darken everything outside the scope circle: four slabs plus a thick
	# ring that covers the square corners of the bounding box.
	draw_rect(Rect2(0.0, 0.0, rect.size.x, center.y - radius), black)
	draw_rect(Rect2(0.0, center.y + radius, rect.size.x, rect.size.y - center.y - radius), black)
	draw_rect(Rect2(0.0, center.y - radius, center.x - radius, radius * 2.0), black)
	draw_rect(Rect2(center.x + radius, center.y - radius, rect.size.x - center.x - radius, radius * 2.0), black)
	draw_arc(center, radius + radius * 0.42, 0.0, TAU, 96, black, radius * 0.85, true)
	# Scope tube rim.
	draw_arc(center, radius, 0.0, TAU, 96, Color(0.05, 0.05, 0.05), 6.0, true)
	draw_arc(center, radius - 4.0, 0.0, TAU, 96, Color(0.25, 0.25, 0.25, 0.6), 2.0, true)
	# PU reticle: thin crosshair, thicker posts, centre chevron point.
	var ink := Color(0.02, 0.02, 0.02, 0.92)
	draw_line(center + Vector2(-radius, 0.0), center + Vector2(radius, 0.0), ink, 1.6, true)
	draw_line(center + Vector2(0.0, -radius), center + Vector2(0.0, radius), ink, 1.6, true)
	draw_line(center + Vector2(-radius, 0.0), center + Vector2(-radius * 0.45, 0.0), ink, 5.0, true)
	draw_line(center + Vector2(radius * 0.45, 0.0), center + Vector2(radius, 0.0), ink, 5.0, true)
	draw_line(center + Vector2(0.0, radius * 0.45), center + Vector2(0.0, radius), ink, 5.0, true)
	# Mil dots below centre for range estimation.
	for i in range(1, 4):
		draw_circle(center + Vector2(0.0, radius * 0.18 * float(i)), 2.2, ink)
