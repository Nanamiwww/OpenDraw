package uk.ac.cam.ch.wwmm.opsin;

import java.util.HashMap;
import java.util.Map;

import dk.brics.automaton.RunAutomaton;

/** The automata published with OPSIN (see Pack.java), by name. */
public class AutomatonInitialiser {
    private static final Map<String, RunAutomaton> AUTOMATA = new HashMap<>();
    private static final Map<String, String> HASHES = new HashMap<>();

    AutomatonInitialiser(String resourcePath) { }

    public static void put(String name, String regexHash, RunAutomaton automaton) {
        AUTOMATA.put(name, automaton);
        HASHES.put(name, regexHash);
    }

    RunAutomaton loadAutomaton(String automatonName, String regex, boolean tableize, boolean reverseAutomaton) {
        String name = reverseAutomaton ? automatonName + "_reversed_" : automatonName;
        RunAutomaton found = AUTOMATA.get(name);
        if (found == null) throw new IllegalStateException("no automaton " + name);
        if (!Integer.toString(regex.hashCode()).equals(HASHES.get(name))) throw new IllegalStateException("automaton made for another expression: " + name);
        return found;
    }
}
