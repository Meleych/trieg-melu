package coreunit;

import arc.Events;
import arc.struct.ObjectSet;
import arc.util.Log;
import arc.util.serialization.Jval;
import mindustry.game.EventType.Trigger;
import mindustry.mod.Mod;
import mindustry.type.UnitType;

import static mindustry.Vars.*;

public class CoreUnitLib extends Mod{
    /** Saved with the map rules, so a loaded save knows the library turned game over off. */
    private static final String held = "core-unit-lib-held";

    private final ObjectSet<UnitType> coreUnits = new ObjectSet<>();

    @Override
    public void init(){
        //content is loaded by now: read core-units.hjson from the root of every enabled mod
        for(var mod : mods.list()){
            var file = mod.root.child("core-units.hjson");
            if(!mod.enabled() || !file.exists()) continue;

            try{
                for(var entry : Jval.read(file.readString()).asArray()){
                    UnitType unit = content.unit(mod.name + "-" + entry.asString());
                    if(unit == null) unit = content.unit(entry.asString());

                    if(unit == null){
                        Log.warn("Core Unit Library: no unit named '@' (mod @)", entry.asString(), mod.name);
                    }else{
                        coreUnits.add(unit);
                        Log.info("Core Unit Library: added @", unit.name);
                    }
                }
            }catch(Exception e){
                Log.err("Core Unit Library: could not read core-units.hjson of " + mod.name, e);
            }
        }

        Events.run(Trigger.update, this::update);
    }

    private void update(){
        if(!state.isGame() || state.isEditor() || state.gameOver || net.client()) return;

        var rules = state.rules;
        var team = rules.defaultTeam;

        boolean alive = team.data().units.contains(u -> !u.dead && coreUnits.contains(u.type));
        boolean hasCore = team.cores().size > 0;

        //let the game run its own check when the player is about to win
        boolean attackWon = rules.attackMode && rules.waveTeam.cores().size == 0;
        boolean wavesWon = rules.winWave > 0 && state.wave >= rules.winWave;

        boolean hold = alive && !(hasCore && (attackWon || wavesWon));

        if(hold && rules.canGameOver){
            rules.canGameOver = false;
            rules.tags.put(held, "true");
        }else if(!hold && rules.tags.containsKey(held)){
            //no cores and no core units: the normal check now ends the game
            rules.canGameOver = true;
            rules.tags.remove(held);
        }
    }
}