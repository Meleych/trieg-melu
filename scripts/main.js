// ==================== B-073 ring + asteroids ====================
(function(){
//Ew vibecoded111!!!
// --------------------------------------------------------------------
// ring + asteroids for planet B-073
// --------------------------------------------------------------------
var CFG = {
    planetName: "b-073",      // matched against the end of the planet's name (case-insensitive)

    // ---- ring (sizes are multiples of the planet's radius) ----
    ringInner: 1.45,
    ringOuter: 2.40,
    ringTilt: 12,             // degrees, tilt of ring plane relative to the equator
    ringSeed: 16,

    // ---- asteroids ----
    asteroidCount: 160,
    beltInner: 1.55,          // orbit range (multiples of planet radius)
    beltOuter: 3.40,
    beltTilt: 6,              // random orbit inclination, +/- degrees
    orbitSpeed: 0.15,         // bigger = faster
    minSize: 0.012,           // rock size range (multiples of planet radius)
    maxSize: 0.050,
    rockVariants: 4,          // number of different rock shapes
    seed: 4242,

    counterSpin: true,        // keep ring/asteroids from rotating with the planet's own spin
    ambient: 0.22             // darkness of the unlit side of rocks (0 = black, 1 = no shading)
};

// --------------------------------------------------------------------
var GL = Packages.arc.graphics.Gl;
var JArray = Packages.java.lang.reflect.Array;
var GenericMesh = Packages.mindustry.graphics.g3d.GenericMesh;
var Mat3D = Packages.arc.math.geom.Mat3D;

function rng(seed){
    var s = seed % 4294967296;
    return function(){
        s = (s * 1664525 + 1013904223) % 4294967296;
        return s / 4294967296;
    };
}

function packColor(r, g, b, a){
    return Packages.arc.graphics.Color.toFloatBits(r, g, b, a);
}

// verts: 7 floats per vertex -> x y z nx ny nz packedColor
function makeMesh(verts, idx){
    var va = JArray.newInstance(Packages.java.lang.Float.TYPE, verts.length);
    for(var i = 0; i < verts.length; i++) va[i] = verts[i];

    var ia = JArray.newInstance(Packages.java.lang.Short.TYPE, idx.length);
    for(var j = 0; j < idx.length; j++) ia[j] = idx[j];

    var VA = Packages.arc.graphics.VertexAttribute;
    var attrs = JArray.newInstance(VA, 3);
    attrs[0] = VA.position3;
    attrs[1] = VA.normal;
    attrs[2] = VA.color;

    var mesh = new Packages.arc.graphics.Mesh(true, Math.round(verts.length / 7), idx.length, attrs);
    mesh.setVertices(va);
    mesh.setIndices(ia);
    return mesh;
}

// анальные шарики хз
var ROCK_COLORS = [
    [0.35, 0.29, 0.26],   // света нет
    [0.45, 0.38, 0.33],   // цвет говна
    [0.61, 0.40, 0.26],   // хз
    [0.89, 0.56, 0.36]    // оранжевый
];

function buildRock(seed){
    var r = rng(seed);
    var t = (1 + Math.sqrt(5)) / 2;

    function norm(p){
        var l = Math.sqrt(p[0] * p[0] + p[1] * p[1] + p[2] * p[2]);
        return [p[0] / l, p[1] / l, p[2] / l];
    }

    var v = [
        [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
        [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
        [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]
    ].map(norm);

    var faces = [
        [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
        [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
        [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
        [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
    ];

    // subdivide once
    var cache = {};
    function mid(a, b){
        var k = a < b ? a + "_" + b : b + "_" + a;
        if(cache[k] !== undefined) return cache[k];
        var p = v[a], q = v[b];
        v.push(norm([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]));
        cache[k] = v.length - 1;
        return cache[k];
    }
    var faces2 = [];
    for(var f = 0; f < faces.length; f++){
        var a = faces[f][0], b = faces[f][1], c = faces[f][2];
        var ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
        faces2.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }

    // lumpy + squashed
    var sx = 0.75 + r() * 0.5, sy = 0.65 + r() * 0.5, sz = 0.75 + r() * 0.5;
    for(var i = 0; i < v.length; i++){
        var d = 0.72 + r() * 0.42;
        v[i] = [v[i][0] * d * sx, v[i][1] * d * sy, v[i][2] * d * sz];
    }

    var base = ROCK_COLORS[Math.floor(r() * ROCK_COLORS.length)];
    var verts = [], idx = [];

    for(var k = 0; k < faces2.length; k++){
        var P0 = v[faces2[k][0]], P1 = v[faces2[k][1]], P2 = v[faces2[k][2]];
        var ux = P1[0] - P0[0], uy = P1[1] - P0[1], uz = P1[2] - P0[2];
        var wx = P2[0] - P0[0], wy = P2[1] - P0[1], wz = P2[2] - P0[2];
        var n = norm([uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx]);
        var cx = (P0[0] + P1[0] + P2[0]) / 3, cy = (P0[1] + P1[1] + P2[1]) / 3, cz = (P0[2] + P1[2] + P2[2]) / 3;
        if(n[0] * cx + n[1] * cy + n[2] * cz < 0) n = [-n[0], -n[1], -n[2]];

        var shade = 0.78 + r() * 0.3;
        var col = packColor(
            Math.min(1, base[0] * shade),
            Math.min(1, base[1] * shade),
            Math.min(1, base[2] * shade), 1);

        var o = verts.length / 7;
        var P = [P0, P1, P2];
        for(var m = 0; m < 3; m++){
            verts.push(P[m][0], P[m][1], P[m][2], n[0], n[1], n[2], col);
        }
        // both windings so it renders no matter how face culling is set
        idx.push(o, o + 1, o + 2, o, o + 2, o + 1);
    }
    return makeMesh(verts, idx);
}

// да хуй его знает как это работает, но оно работает
function buildRing(R){
    var BANDS = 32, SEGS = 80;
    var r = rng(CFG.ringSeed);
    var inner = CFG.ringInner * R, outer = CFG.ringOuter * R;

    var noise = [];
    for(var i = 0; i <= BANDS; i++) noise.push(r());

    function smooth(a, b, x){
        var t = Math.max(0, Math.min(1, (x - a) / (b - a)));
        return t * t * (3 - 2 * t);
    }

    // returns [r, g, b, a] for radial position f in 0..1
    function profile(f, j){
        var band = 0.5 + 0.22 * Math.sin(f * 41) + 0.16 * Math.sin(f * 117 + 1.7) + (noise[j] - 0.5) * 0.5;
        band = Math.max(0, Math.min(1, band));

        var warm = Math.max(0, Math.min(1, 0.5 + 0.5 * Math.sin(f * 9 + 0.6)));
        var cr = 0.46 + (0.89 - 0.46) * warm, cg = 0.36 + (0.66 - 0.36) * warm, cb = 0.29 + (0.45 - 0.29) * warm;
        var bright = 0.65 + 0.5 * band;

        var a = 0.18 + 0.62 * band;
        // gap in the ring, like the Cassini division
        a *= 1 - 0.93 * (smooth(0.58, 0.60, f) - smooth(0.64, 0.66, f));
        // soft inner/outer edges
        a *= smooth(0.0, 0.07, f) * (1 - smooth(0.92, 1.0, f));

        return [Math.min(1, cr * bright), Math.min(1, cg * bright), Math.min(1, cb * bright), a];
    }

    var verts = [], idx = [];
    for(var s = 0; s <= SEGS; s++){
        var ang = s / SEGS * Math.PI * 2;
        var cs = Math.cos(ang), sn = Math.sin(ang);
        for(var j = 0; j <= BANDS; j++){
            var f = j / BANDS;
            var rad = inner + (outer - inner) * f;
            var c = profile(f, j);
            verts.push(cs * rad, 0, sn * rad, 0, 1, 0, packColor(c[0], c[1], c[2], c[3]));
        }
    }
    for(var s2 = 0; s2 < SEGS; s2++){
        for(var j2 = 0; j2 < BANDS; j2++){
            var a = s2 * (BANDS + 1) + j2, b = a + 1;
            var c2 = (s2 + 1) * (BANDS + 1) + j2, d = c2 + 1;
            idx.push(a, b, c2, b, d, c2);   // front
            idx.push(a, c2, b, b, c2, d);   // back
        }
    }
    return makeMesh(verts, idx);
}

// ---------------------------- shader --------------------------------
var VERT = [
    "attribute vec3 a_position;",
    "attribute vec3 a_normal;",
    "attribute vec4 a_color;",
    "uniform mat4 u_proj;",
    "uniform mat4 u_trans;",
    "uniform vec3 u_light;",
    "uniform float u_lit;",
    "uniform float u_ambient;",
    "varying vec4 v_color;",
    "void main(){",
    "  vec3 n = normalize((u_trans * vec4(a_normal, 0.0)).xyz);",
    "  float l = max(dot(n, u_light), 0.0);",
    "  float shade = mix(1.0, u_ambient + (1.0 - u_ambient) * l, u_lit);",
    "  v_color = vec4(a_color.rgb * shade, a_color.a);",
    "  gl_Position = u_proj * u_trans * vec4(a_position, 1.0);",
    "}"
].join("\n");

var FRAG = [
    "varying vec4 v_color;",
    "void main(){",
    "  gl_FragColor = v_color;",
    "}"
].join("\n");

// ------------------------ the combined extra mesh --------------------
function spinOf(p){
    try{ return p.getRotation(); }catch(e){ return 0; }
}

function createExtras(planet){
    var built = false;
    var ring = null, shader = null;
    var rocks = [];
    var belt = [];
    var base = new Mat3D();
    var m = new Mat3D();

    function build(){
        var R = planet.radius;

        shader = new Packages.arc.graphics.gl.Shader(VERT, FRAG);
        ring = buildRing(R);

        for(var i = 0; i < CFG.rockVariants; i++) rocks.push(buildRock(CFG.seed + i * 977));

        var r = rng(CFG.seed);
        for(var k = 0; k < CFG.asteroidCount; k++){
            var u = Math.pow(r(), 1.2);
            var orbit = CFG.beltInner + (CFG.beltOuter - CFG.beltInner) * u;
            var size = CFG.minSize + (CFG.maxSize - CFG.minSize) * Math.pow(r(), 2.2);

            var ax = r() - 0.5, ay = r() - 0.5, az = r() - 0.5;
            var al = Math.sqrt(ax * ax + ay * ay + az * az) || 1;

            belt.push({
                r: orbit * R,
                incl: (r() - 0.5) * 2 * CFG.beltTilt,
                node: r() * 360,
                phase: r() * 360,
                speed: CFG.orbitSpeed / Math.pow(orbit, 1.5),   // inner rocks move faster
                s: size * R,
                ax: ax / al, ay: ay / al, az: az / al,
                tumble: (r() * 2 - 1) * 1.6,
                v: Math.floor(r() * CFG.rockVariants)
            });
        }
        built = true;
    }

    return new GenericMesh({
        preRender: function(params){},

        render: function(params, projection, transform){
            if(!built) build();

            var t = Packages.arc.util.Time.globalTime;

            // sun is at the system origin, so light comes from the opposite of the planet's position
            var pos = planet.position;
            var lx = -pos.x, ly = -pos.y, lz = -pos.z;
            var ll = Math.sqrt(lx * lx + ly * ly + lz * lz);
            if(ll < 0.0001){ lx = 1; ly = 0.3; lz = 0.2; ll = Math.sqrt(1.13); }
            lx /= ll; ly /= ll; lz /= ll;

            base.set(transform);
            if(CFG.counterSpin) base.rotate(0, 1, 0, -spinOf(planet));
            base.rotate(0, 0, 1, CFG.ringTilt);

            shader.bind();
            shader.setUniformMatrix4("u_proj", projection.val);
            shader.setUniformf("u_light", lx, ly, lz);
            shader.setUniformf("u_ambient", CFG.ambient);

            GL.enable(GL.depthTest);
            GL.depthMask(true);

            // 1) asteroids (opaque, lit)
            shader.setUniformf("u_lit", 1.0);
            for(var i = 0; i < belt.length; i++){
                var a = belt[i];
                m.set(base);
                m.rotate(0, 1, 0, a.node);
                m.rotate(1, 0, 0, a.incl);
                m.rotate(0, 1, 0, a.phase + a.speed * t);
                m.translate(a.r, 0, 0);
                m.rotate(a.ax, a.ay, a.az, a.tumble * t);
                m.scale(a.s, a.s, a.s);
                shader.setUniformMatrix4("u_trans", m.val);
                rocks[a.v].render(shader, GL.triangles);
            }

            // 2) ring (translucent, drawn last, doesn't write depth)
            shader.setUniformf("u_lit", 0.0);
            shader.setUniformMatrix4("u_trans", base.val);
            GL.enable(GL.blend);
            GL.blendFunc(GL.srcAlpha, GL.oneMinusSrcAlpha);
            GL.depthMask(false);
            ring.render(shader, GL.triangles);

            GL.depthMask(true);
            Packages.arc.graphics.Blending.normal.apply();
        },

        dispose: function(){
            if(!built) return;
            ring.dispose();
            for(var i = 0; i < rocks.length; i++) rocks[i].dispose();
            shader.dispose();
            built = false;
            rocks = [];
            belt = [];
        }
    });
}

// Keep the game running while a configured core unit is still alive.
var coreUnitNames = ["core-nexus"];
var coreUnits = [];
var missingCoreUnitsLogged = false;
var coreUnitsResolved = false;
var coreUnitTag = "core-unit-lib-held";

Events.run(Packages.mindustry.game.EventType.Trigger.update, function(){
    if(!coreUnitsResolved){
        for(var i = 0; i < coreUnitNames.length; i++){
            var unit = Vars.content.unit("trieg-melu-" + coreUnitNames[i]);
            if(unit == null) unit = Vars.content.unit(coreUnitNames[i]);
            if(unit != null) coreUnits.push(unit);
        }

        coreUnitsResolved = coreUnits.length > 0;
        if(!coreUnitsResolved && !missingCoreUnitsLogged){
            Log.warn("[Trieg] configured core units were not found");
            missingCoreUnitsLogged = true;
        }
    }

    if(!Vars.state.isGame() || Vars.state.isEditor() || Vars.state.gameOver || Vars.net.client()) return;

    var rules = Vars.state.rules;
    var team = rules.defaultTeam;
    var alive = false;
    team.data().units.each(function(unit){
        if(unit.dead) return;
        for(var i = 0; i < coreUnits.length; i++){
            if(unit.type.equals(coreUnits[i])) alive = true;
        }
    });

    var hasCore = team.cores().size > 0;
    var attackWon = rules.attackMode && rules.waveTeam.cores().size === 0;
    var wavesWon = rules.winWave > 0 && Vars.state.wave >= rules.winWave;
    var hold = alive && !(hasCore && (attackWon || wavesWon));

    if(hold && rules.canGameOver){
        rules.canGameOver = false;
        rules.tags.put(coreUnitTag, "true");
    }else if(!hold && rules.tags.containsKey(coreUnitTag)){
        rules.canGameOver = true;
        rules.tags.remove(coreUnitTag);
    }
});

// ------------------------- hook into B-073 ---------------------------
function attachToPlanet(){
    var list = Vars.content.planets();
    var target = null;
    for(var i = 0; i < list.size; i++){
        var p = list.get(i);
        var n = String(p.name).toLowerCase();
        if(n.length >= CFG.planetName.length && n.substr(n.length - CFG.planetName.length) === CFG.planetName){
            target = p;
            break;
        }
    }
    if(target == null){
        Log.err("[B-073 ring] planet '" + CFG.planetName + "' not found, ring not added");
        return;
    }

    var extras = createExtras(target);

    function wrap(orig){
        return new GenericMesh({
            preRender: function(params){
                if(orig != null){ try{ orig.preRender(params); }catch(e){} }
            },
            render: function(params, projection, transform){
                if(orig != null) orig.render(params, projection, transform);
                extras.render(params, projection, transform);
            },
            dispose: function(){
                if(orig != null) orig.dispose();
                extras.dispose();
            }
        });
    }

    // for any later (re)load of the planet's mesh
    var oldLoader = target.meshLoader;
    target.meshLoader = new Packages.arc.func.Prov({
        get: function(){ return wrap(oldLoader.get()); }
    });

    // and for the mesh that is already loaded
    if(target.mesh != null){
        target.mesh = wrap(target.mesh);
    }

    Log.info("[B-073 ring] ring + asteroids attached to " + target.name);
     Log.info("[Trieg] main.js loaded successfully!");
}

Events.on(Packages.mindustry.game.EventType.ClientLoadEvent, function(e){
    try{
        attachToPlanet();
    }catch(err){
        Log.err("[B-073 ring] failed to attach: " + err);
    }
});
// --------------------------------------------------------------------
// ring + asteroids for B-073
// --------------------------------------------------------------------
})();