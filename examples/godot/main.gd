extends Node2D
# Only res://art/body.png and wisp.json are needed for this example.
const KEYS = {KEY_LEFT:"movingLeft", KEY_RIGHT:"movingRight", KEY_SPACE:"hop",
    KEY_I:"idle", KEY_M:"greeting", KEY_L:"working", KEY_T:"waiting",
    KEY_S:"sad", KEY_R:"review"}
@onready var actor: Sprite2D = $Actor
var atlas: Dictionary
var sheet: Texture2D
var dummy: Texture2D
var foot := Vector2i.ZERO
var pivot := Vector2i.ZERO
var zoom := 1
var using_wisp := false
var action := "idle"
var queued := ""
var elapsed := 0.0
var pose_id := ""
var stage_size := Vector2i.ZERO

func _ready() -> void:
    atlas = JSON.parse_string(FileAccess.get_file_as_string("res://art/wisp.json"))
    if atlas.get("schema") != "wisp.atlas/1":
        push_error("Expected wisp.atlas/1")
        get_tree().quit(1)
        return
    sheet = load("res://art/" + atlas.body)
    var block := Image.create(20, 30, false, Image.FORMAT_RGBA8)
    block.fill(Color("556960"))
    dummy = ImageTexture.create_from_image(block)
    get_viewport().size_changed.connect(_resize)
    _resize()
    swap_actor(true)
    if "--test" in OS.get_cmdline_user_args():
        set_process(false)
        call_deferred("_test")

func _test() -> void:
    load("res://check.gd").run(self)

func _resize() -> void:
    fit(Vector2i(get_viewport_rect().size))

func fit(size_px: Vector2i) -> void:
    stage_size = size_px
    var cell := Vector2i(atlas.cell[0], atlas.cell[1])
    zoom = maxi(1, floori(minf(float(size_px.x) / cell.x, float(size_px.y - 88) / cell.y)))
    # Integer scale, one floor line, one pivot. Never recenter on a visible bbox.
    foot = Vector2i(floori(size_px.x * 0.5), floori((size_px.y + 24 + cell.y * zoom) * 0.5) - 23 * zoom)
    $State.position.y = size_px.y - 34
    $Help.visible = size_px.y >= 228
    _place()
    queue_redraw()

func _draw() -> void:
    draw_rect(Rect2(0, foot.y, stage_size.x, stage_size.y - foot.y),Color("b4c6bd"))
    draw_rect(Rect2(0, foot.y, stage_size.x, 1),Color("91aa9d"))

func _place() -> void:
    pivot = Vector2i(atlas.anchor[0], atlas.anchor[1]) if using_wisp else Vector2i(10,30)
    actor.position = Vector2(foot - pivot * zoom)
    actor.scale = Vector2.ONE * zoom

func swap_actor(enable: bool) -> void:
    using_wisp = enable
    actor.texture = sheet if enable else dummy
    actor.region_enabled = enable
    actor.region_filter_clip_enabled = true
    _place()
    start("idle")

func start(id: String, at: float = 0.0) -> void:
    action = id
    elapsed = at
    queued = ""
    show_frame()

func play(id: String) -> void:
    if not using_wisp or not atlas.actions.has(id):
        return
    var clip: Dictionary = atlas.actions[action]
    if clip.has("commitMs") and elapsed >= clip.commitMs[0] and elapsed < clip.commitMs[1]:
        queued = id
    elif clip.mode == "sleep" and id != "review":
        queued = id
        if elapsed >= clip.loopMs[0] and elapsed < clip.wakeMs[0]:
            elapsed = clip.wakeMs[0]
    elif action != "review" or id != "review":
        start(id)
    show_frame()

func _process(dt: float) -> void:
    advance(dt * 1000.0)

func advance(ms: float) -> void:
    if not using_wisp:
        return
    var clip: Dictionary = atlas.actions[action]
    elapsed += ms
    if clip.has("commitMs") and queued != "" and elapsed >= clip.commitMs[1]:
        start(queued, elapsed - clip.commitMs[1])
        advance(0)
        return
    if clip.mode == "sleep" and queued != "" and elapsed >= clip.loopMs[0] and elapsed < clip.loopMs[1]:
        elapsed = clip.wakeMs[0] + (elapsed - clip.loopMs[0])
    if clip.has("loopMs") and queued == "" and elapsed >= clip.loopMs[1]:
        var a: float = clip.loopMs[0]
        elapsed = a + fposmod(elapsed - a, clip.loopMs[1] - a)
    elif elapsed >= clip.durationMs:
        start(queued if queued != "" else "idle", elapsed - clip.durationMs)
        advance(0)
        return
    show_frame()

func show_frame() -> void:
    if not using_wisp:
        $State.text = "Placeholder    /    TAB to use Wisp"
        return
    var t := elapsed
    for frame in atlas.actions[action].frames:
        if t < frame.ms:
            var r: Array = frame.rect
            actor.region_rect = Rect2(r[0],r[1],r[2],r[3])
            pose_id = frame.pose
            $State.text = "Wisp    /    %s    /    %dx" % [action,zoom]
            return
        t -= frame.ms

func _unhandled_key_input(event: InputEvent) -> void:
    if event is InputEventKey and event.pressed and not event.echo:
        if event.keycode == KEY_TAB:
            swap_actor(not using_wisp)
        elif KEYS.has(event.keycode):
            play(KEYS[event.keycode])
