extends RefCounted
# Exercise the same Sprite2D and input entry the scene uses when running.
static func run(scene: Node2D) -> void:
    var data: Dictionary = scene.atlas
    var foot: Vector2i = scene.foot
    var actor: Sprite2D = scene.actor
    var count := 0
    var sizes := []
    var error := []
    # Verify the actual imported texture. Godot's default alpha-border fix
    # can silently repaint near-transparent pixels even in a lossless import.
    var textures := {}
    for file in [data.body, data.gaze.texture, data.particles.texture]:
        var source := Image.new()
        source.load_png_from_buffer(FileAccess.get_file_as_bytes("res://art/" + file))
        var tex: Texture2D = load("res://art/" + file)
        var imported: Image = tex.get_image()
        source.convert(Image.FORMAT_RGBA8)
        imported.convert(Image.FORMAT_RGBA8)
        var identical := source.get_data() == imported.get_data()
        textures[file] = {"rgba":identical,"w":imported.get_width(),"h":imported.get_height()}
        if not identical:
            error.append("RGBA import " + file)
    var key := InputEventKey.new()
    key.pressed = true
    key.keycode = KEY_TAB
    for wanted in [false,true]:
        scene._unhandled_key_input(key)
        if scene.using_wisp != wanted or floor(actor.position + Vector2(scene.pivot * scene.zoom)) != Vector2(foot):
            error.append("swap")
    if not actor.texture is CompressedTexture2D or actor.texture_filter != CanvasItem.TEXTURE_FILTER_NEAREST:
        error.append("texture import")
    for size in [Vector2i(219,235),Vector2i(384,356),Vector2i(640,450),Vector2i(935,800)]:
        scene.fit(size)
        sizes.append([size.x,size.y,scene.zoom,scene.foot.x,scene.foot.y])
        if actor.scale.x != floor(actor.scale.x) or actor.position != floor(actor.position) or actor.position + Vector2(scene.pivot * scene.zoom) != Vector2(scene.foot):
            error.append("pivot")
    for id in data.actions:
        scene.start(id)
        for f in data.actions[id].frames:
            var r: Array = f.rect
            if actor.region_rect != Rect2(r[0],r[1],r[2],r[3]) or scene.pose_id != f.pose:
                error.append([id,f.pose,scene.pose_id])
            if r[0] + r[2] > actor.texture.get_width() or r[1] + r[3] > actor.texture.get_height():
                error.append("outside sheet")
            count += 1
            if id == "review" and scene.elapsed + f.ms == data.actions.review.loopMs[1]:
                scene.play("idle")
            else:
                scene.advance(f.ms)
        if scene.action != "idle":
            error.append("exit " + id)
    scene.start("idle")
    for k in [KEY_LEFT, KEY_RIGHT, KEY_SPACE]:
        key.keycode = k
        scene._unhandled_key_input(key)
        if scene.action != scene.KEYS[k]:
            error.append("key")
    scene.advance(438)
    scene.play("review")
    scene.play("movingLeft")
    scene.advance(data.actions.hop.commitMs[1] - 439)
    if scene.action != "hop":
        error.append("in flight")
    scene.advance(1)
    if scene.action != "movingLeft":
        error.append("latest landing request")
    scene.start("review")
    scene.advance(9600)
    if scene.action != "review" or not scene.pose_id.begins_with("review"):
        error.append("sleep loop")
    scene.play("idle")
    scene.advance(data.actions.review.wakeMs[1] - data.actions.review.wakeMs[0])
    if scene.action != "idle":
        error.append("wake")
    scene.play("greeting")
    scene.advance(300)
    var picked: Image = actor.texture.get_image().get_region(Rect2i(actor.region_rect))
    var digest := HashingContext.new()
    digest.start(HashingContext.HASH_SHA256)
    digest.update(picked.get_data())
    var result := {"textures":textures, "at300RGBA":digest.finish().hex_encode(), "game":"Wisp Swap","version":data.version,"sheet":actor.texture.resource_path,
        "engine": Engine.get_version_info().string,"frames":count,"sizes":sizes,
        "greetingAt300":scene.pose_id,"greetingTotalMs":data.actions.greeting.durationMs,
        "rectAt300":[actor.region_rect.position.x,actor.region_rect.position.y],"errors":error}
    print("WISP_CHECK ", JSON.stringify(result))
    scene.get_tree().quit(0 if error.is_empty() else 1)
